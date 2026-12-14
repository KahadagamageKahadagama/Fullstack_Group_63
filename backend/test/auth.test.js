const chai = require("chai");
const chaiHttp = require("chai-http");
const app = require("../src/app");
const { createUser } = require("./helpers");

chai.use(chaiHttp);
const { expect } = chai;

describe("Auth: POST /api/auth/login", () => {
  it("logs in with correct credentials and returns a token", async () => {
    const user = await createUser({ password: "Password@123" });

    const res = await chai.request(app)
      .post("/api/auth/login")
      .send({ email: user.email, password: "Password@123" });

    expect(res).to.have.status(200);
    expect(res.body).to.have.property("token");
    expect(res.body.user.role).to.equal("customer");
  });

  it("rejects an incorrect password", async () => {
    const user = await createUser({ password: "Password@123" });

    const res = await chai.request(app)
      .post("/api/auth/login")
      .send({ email: user.email, password: "WrongPassword" });

    expect(res).to.have.status(401);
  });

  it("rejects a deactivated account even with the correct password", async () => {
    const user = await createUser({ password: "Password@123" });
    user.isActive = false;
    await user.save();

    const res = await chai.request(app)
      .post("/api/auth/login")
      .send({ email: user.email, password: "Password@123" });

    expect(res).to.have.status(401);
  });
});