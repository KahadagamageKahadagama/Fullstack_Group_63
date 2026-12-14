const chai = require("chai");
const chaiHttp = require("chai-http");
const app = require("../src/app");
const Movie = require("../src/models/Movie");
const Auditorium = require("../src/models/Auditorium");
const Screening = require("../src/models/Screening");
const { createBranch, createUser, tokenFor } = require("./helpers");

chai.use(chaiHttp);
const { expect } = chai;

describe("Seat holds: concurrent requests for the same seat", () => {
  it("allows exactly one of many simultaneous hold requests to succeed", async function () {
    this.timeout(10000);

    const branch = await createBranch();
    const movie = await Movie.create({ title: "Race Test Movie", durationMinutes: 100, status: "now_showing" });
    const auditorium = await Auditorium.create({
      branchId: branch._id,
      name: "Test Screen",
      rows: [{ label: "A", seatCount: 10 }],
    });
    const screening = await Screening.create({
      movieId: movie._id,
      branchId: branch._id,
      auditoriumId: auditorium._id,
      startTime: new Date(Date.now() + 3600000),
      endTime: new Date(Date.now() + 3600000 + 100 * 60000),
      prices: { standard: 1000 },
    });
    const user = await createUser({ role: "customer" });
    const token = tokenFor(user);

    // Fire 10 simultaneous hold requests at the same seat
    const attempts = Array.from({ length: 10 }, () =>
      chai.request(app)
        .post(`/api/screenings/${screening._id}/seats/A5/hold`)
        .set("Authorization", `Bearer ${token}`)
    );
    const results = await Promise.all(attempts);

    const succeeded = results.filter((r) => r.status === 201);
    const conflicts = results.filter((r) => r.status === 409);

    expect(succeeded).to.have.lengthOf(1);
    expect(conflicts).to.have.lengthOf(9);
  });
});