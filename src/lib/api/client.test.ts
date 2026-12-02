import { beforeEach, describe, expect, it, vi } from "vitest";
import { ApiError, rbacGet, rbacPost, unwrap, withQuery } from "./client";

const json = (status: number, body: unknown) => new Response(JSON.stringify(body), { status });
const ok = (body: unknown) => json(200, { response_header: { status: "SUCCESS" }, response_body: body });
const fetchMock = vi.fn<typeof fetch>();

beforeEach(() => {
  fetchMock.mockReset();
  vi.stubGlobal("fetch", fetchMock);
});

describe("withQuery", () => {
  it("drops empty values", () => {
    expect(withQuery("/users/list", { realm: "staff", search: "" , x: undefined })).toBe("/users/list?realm=staff");
    expect(withQuery("/ping")).toBe("/ping");
  });
});

describe("unwrap", () => {
  it("returns the response_body of a SUCCESS envelope", () => {
    expect(unwrap({ response_header: { status: "SUCCESS" }, response_body: [1] }, 200)).toEqual([1]);
  });

  it("throws on a FAILURE envelope even with a 200", () => {
    expect(() => unwrap({ response_header: { status: "FAILURE", error_code: "X", error_message: "bad" } }, 200)).toThrow("bad");
  });

  it("passes a body that is not an envelope through", () => {
    expect(unwrap({ a: 1 }, 200)).toEqual({ a: 1 });
  });
});

describe("rbacRequest", () => {
  it("calls the proxy with the query and returns the body", async () => {
    fetchMock.mockResolvedValueOnce(ok([{ name: "staff" }]));

    await expect(rbacGet("/applications/list", { realm: "staff" })).resolves.toEqual([{ name: "staff" }]);
    expect(fetchMock.mock.calls[0][0]).toBe("/api/rbac/applications/list?realm=staff");
  });

  it("sends JSON on POST", async () => {
    fetchMock.mockResolvedValueOnce(ok({ id: "u1" }));

    await rbacPost("/users/u1/roles/grant", { client_id: "c", name: "r" }, { realm: "staff" });
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe("/api/rbac/users/u1/roles/grant?realm=staff");
    expect(init?.method).toBe("POST");
    expect(JSON.parse(init?.body as string)).toEqual({ client_id: "c", name: "r" });
  });

  it("turns an error envelope into an ApiError with status and error_code", async () => {
    fetchMock.mockResolvedValueOnce(
      json(502, { response_header: { status: "FAILURE", error_code: "SERVICE_UNREACHABLE", error_message: "admin API down" } }),
    );

    const err = await rbacPost("/applications/staff/app/roles/create", { name: "x" }).catch((e) => e);
    expect(err).toBeInstanceOf(ApiError);
    expect(err).toMatchObject({ status: 502, code: "SERVICE_UNREACHABLE", message: "admin API down" });
  });

  it("falls back to the error_code when there is no message", async () => {
    fetchMock.mockResolvedValueOnce(json(409, { response_header: { status: "FAILURE", error_code: "ALREADY_EXISTS" } }));

    await expect(rbacPost("/applications/create", {})).rejects.toThrow("ALREADY_EXISTS");
  });

  it("reports a network failure as status 0", async () => {
    fetchMock.mockRejectedValueOnce(new TypeError("fetch failed"));

    await expect(rbacGet("/ping")).rejects.toMatchObject({ status: 0 });
  });
});
