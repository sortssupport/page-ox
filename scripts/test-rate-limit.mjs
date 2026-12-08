/** Request limiting helpers: src/lib/server/rateLimit.ts */
import { ConcurrencyLimiter, getClientIp, RateLimiter } from "../src/lib/server/rateLimit.ts";
import { assert, runTests } from "./test-helpers.mjs";

const request = (headers) => new Request("http://localhost/", { headers });

await runTests("rate-limit", {
  "client IP uses the proxy-appended X-Forwarded-For entry": () => {
    delete process.env.TRUSTED_PROXY_HOPS;
    assert.equal(getClientIp(request({ "x-forwarded-for": "6.6.6.6, 1.2.3.4" })), "1.2.3.4");
    process.env.TRUSTED_PROXY_HOPS = "2";
    assert.equal(getClientIp(request({ "x-forwarded-for": "6.6.6.6, 1.2.3.4, 10.0.0.1" })), "1.2.3.4");
    delete process.env.TRUSTED_PROXY_HOPS;
    assert.equal(getClientIp(request({ "x-real-ip": "9.9.9.9" })), "9.9.9.9");
    assert.equal(getClientIp(request({})), "unknown");
  },
  "fixed window limiter": () => {
    const limiter = new RateLimiter(2, 1000);
    assert.equal(limiter.hit("a", 0), false);
    assert.equal(limiter.hit("a", 10), false);
    assert.equal(limiter.isLimited("a", 20), true);
    assert.equal(limiter.hit("a", 20), true);
    assert.equal(limiter.isLimited("b", 20), false, "keys are independent");
    assert.equal(limiter.isLimited("a", 1500), false, "window expires");
    limiter.hit("c", 0);
    limiter.reset("c");
    assert.equal(limiter.isLimited("c", 0), false);
  },
  "limiter memory stays bounded": () => {
    const limiter = new RateLimiter(1, 60_000, 100);
    for (let i = 0; i < 1000; i++) limiter.hit(`ip-${i}`, i);
    assert.equal(limiter.isLimited("ip-999", 1000), true, "recent keys are kept");
    assert.equal(limiter.isLimited("ip-0", 1000), false, "oldest keys were evicted");
  },
  "concurrency limiter caps parallel jobs and rejects when the queue is full": async () => {
    const limiter = new ConcurrencyLimiter(2, 1);
    const tick = () => new Promise((resolve) => setTimeout(resolve, 0));
    let running = 0;
    let peak = 0;
    const finishers = [];
    const job = () =>
      new Promise((resolve) => {
        running += 1;
        peak = Math.max(peak, running);
        finishers.push(() => {
          running -= 1;
          resolve("done");
        });
      });

    const results = [limiter.run(job), limiter.run(job), limiter.run(job)];
    await tick();
    assert.equal(finishers.length, 2, "only two jobs start; the third waits");
    assert.equal(await limiter.run(job), null, "a fourth job is refused (2 running + 1 queued)");

    finishers.shift()();
    await tick();
    assert.equal(finishers.length, 2, "the queued job starts when a slot frees up");
    finishers.splice(0).forEach((finish) => finish());

    assert.deepEqual(await Promise.all(results), [{ value: "done" }, { value: "done" }, { value: "done" }]);
    assert.equal(peak, 2);
  },
});
