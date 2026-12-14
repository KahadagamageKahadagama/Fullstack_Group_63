const chai = require("chai");
const chaiHttp = require("chai-http");
const app = require("../src/app");
const { createBranch, createUser, tokenFor } = require("./helpers");

chai.use(chaiHttp);
const { expect } = chai;

describe("Branch scoping: POST /api/users", () => {
  it("lets a branch manager create staff in their own branch", async () => {
    const branch = await createBranch();
    const manager = await createUser({ role: "branch_manager", branchId: branch._id });

    const res = await chai.request(app)
      .post("/api/users")
      .set("Authorization", `Bearer ${tokenFor(manager)}`)
      .send({ name: "Staff One", email: "staff1@test.com", password: "Password@123", role: "ticketing", branchId: branch._id.toString() });

    expect(res).to.have.status(201);
    expect(res.body.branchId).to.equal(branch._id.toString());
  });

  it("blocks a branch manager from creating staff in a different branch", async () => {
    const ownBranch = await createBranch();
    const otherBranch = await createBranch();
    const manager = await createUser({ role: "branch_manager", branchId: ownBranch._id });

    const res = await chai.request(app)
      .post("/api/users")
      .set("Authorization", `Bearer ${tokenFor(manager)}`)
      .send({ name: "Sneaky", email: "sneaky@test.com", password: "Password@123", role: "ticketing", branchId: otherBranch._id.toString() });

    expect(res).to.have.status(403);
  });

  it("blocks a branch manager from creating an admin account", async () => {
    const branch = await createBranch();
    const manager = await createUser({ role: "branch_manager", branchId: branch._id });

    const res = await chai.request(app)
      .post("/api/users")
      .set("Authorization", `Bearer ${tokenFor(manager)}`)
      .send({ name: "Evil", email: "evil@test.com", password: "Password@123", role: "admin" });

    expect(res).to.have.status(403);
  });

  it("rejects requests with no token at all", async () => {
    const res = await chai.request(app).get("/api/users");
    expect(res).to.have.status(401);
  });
});