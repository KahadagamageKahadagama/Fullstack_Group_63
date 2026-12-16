const chai = require("chai");
const chaiHttp = require("chai-http");
const app = require("../src/app");
const Movie = require("../src/models/Movie");
const Auditorium = require("../src/models/Auditorium");
const Screening = require("../src/models/Screening");
const SeatHold = require("../src/models/SeatHold");
const Booking = require("../src/models/Booking");
const { createBranch, createUser, tokenFor } = require("./helpers");

chai.use(chaiHttp);
const { expect } = chai;

async function setupScreening() {
  const branch = await createBranch();
  const movie = await Movie.create({ title: "Booking Test Movie", durationMinutes: 100, status: "now_showing" });
  const auditorium = await Auditorium.create({
    branchId: branch._id,
    name: "Test Screen",
    rows: [{ label: "A", seatCount: 5 }, { label: "C", seatCount: 5, seatClass: "premium" }],
  });
  const screening = await Screening.create({
    movieId: movie._id,
    branchId: branch._id,
    auditoriumId: auditorium._id,
    startTime: new Date(Date.now() + 3600000),
    endTime: new Date(Date.now() + 3600000 + 100 * 60000),
    prices: { standard: 1000, premium: 1500 },
  });
  return { branch, screening };
}

describe("Bookings: POST /api/bookings", () => {
  it("creates a booking for seats the user holds, and releases the hold", async () => {
    const { screening } = await setupScreening();
    const user = await createUser({ role: "customer" });
    const token = tokenFor(user);

    await SeatHold.create({ screeningId: screening._id, seatLabel: "A1", userId: user._id, expiresAt: new Date(Date.now() + 90000) });

    const res = await chai.request(app)
      .post("/api/bookings")
      .set("Authorization", `Bearer ${token}`)
      .send({ screeningId: screening._id.toString(), seatLabels: ["A1"] });

    expect(res).to.have.status(201);
    expect(res.body.totalAmount).to.equal(1000);
    expect(res.body.paymentReference).to.match(/^MOCK-/);

    const remainingHold = await SeatHold.findOne({ screeningId: screening._id, seatLabel: "A1" });
    expect(remainingHold).to.be.null; // the hold should be gone, replaced by the booking
  });

  it("rejects a booking when the seat isn't held by the caller", async () => {
    const { screening } = await setupScreening();
    const user = await createUser({ role: "customer" });
    const token = tokenFor(user);
    // deliberately no SeatHold created

    const res = await chai.request(app)
      .post("/api/bookings")
      .set("Authorization", `Bearer ${token}`)
      .send({ screeningId: screening._id.toString(), seatLabels: ["A2"] });

    expect(res).to.have.status(409);
    expect(await Booking.countDocuments()).to.equal(0);
  });

  it("releases the seat hold and creates no booking when payment is declined", async () => {
    const { screening } = await setupScreening();
    const user = await createUser({ role: "customer" });
    const token = tokenFor(user);

    await SeatHold.create({ screeningId: screening._id, seatLabel: "C1", userId: user._id, expiresAt: new Date(Date.now() + 90000) });

    const res = await chai.request(app)
      .post("/api/bookings")
      .set("Authorization", `Bearer ${token}`)
      .send({ screeningId: screening._id.toString(), seatLabels: ["C1"], cardNumber: "4000000000000002" });

    expect(res).to.have.status(402);
    expect(await Booking.countDocuments()).to.equal(0);
    expect(await SeatHold.findOne({ screeningId: screening._id, seatLabel: "C1" })).to.be.null;
  });

  it("charges the premium price for a premium seat", async () => {
    const { screening } = await setupScreening();
    const user = await createUser({ role: "customer" });
    const token = tokenFor(user);
    await SeatHold.create({ screeningId: screening._id, seatLabel: "C2", userId: user._id, expiresAt: new Date(Date.now() + 90000) });

    const res = await chai.request(app)
      .post("/api/bookings")
      .set("Authorization", `Bearer ${token}`)
      .send({ screeningId: screening._id.toString(), seatLabels: ["C2"] });

    expect(res).to.have.status(201);
    expect(res.body.totalAmount).to.equal(1500);
  });
});

describe("Ticket validation: POST /api/bookings/validate", () => {
  it("lets ticketing staff validate a ticket once, then rejects reuse", async () => {
    const { branch, screening } = await setupScreening();
    const customer = await createUser({ role: "customer" });
    const staff = await createUser({ role: "ticketing", branchId: branch._id });

    await SeatHold.create({ screeningId: screening._id, seatLabel: "A3", userId: customer._id, expiresAt: new Date(Date.now() + 90000) });
    const bookingRes = await chai.request(app)
      .post("/api/bookings")
      .set("Authorization", `Bearer ${tokenFor(customer)}`)
      .send({ screeningId: screening._id.toString(), seatLabels: ["A3"] });

    const ticketRes = await chai.request(app)
      .get(`/api/bookings/${bookingRes.body._id}/ticket`)
      .set("Authorization", `Bearer ${tokenFor(customer)}`);
    expect(ticketRes).to.have.status(200);
    expect(ticketRes.body.qrDataUrl).to.match(/^data:image\/png;base64,/);

    const ticketToken = require("../src/utils/ticketToken");
    const validToken = ticketToken.sign(bookingRes.body._id);

    const firstScan = await chai.request(app)
      .post("/api/bookings/validate")
      .set("Authorization", `Bearer ${tokenFor(staff)}`)
      .send({ bookingId: bookingRes.body._id, token: validToken });
    expect(firstScan).to.have.status(200);

    const secondScan = await chai.request(app)
      .post("/api/bookings/validate")
      .set("Authorization", `Bearer ${tokenFor(staff)}`)
      .send({ bookingId: bookingRes.body._id, token: validToken });
    expect(secondScan).to.have.status(409); // already used
  });
});