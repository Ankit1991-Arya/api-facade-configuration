import { expect } from "chai";
import esmock from "esmock";

class MockOctokit {  // The fake B
    constructor(params) {  return {
        request() {return {data: "xyz"}}
    } }
}

describe("GitHub Helper", function() {

    it("readContent with success", async function() {
        const githubHelper = await esmock("../../src/githubHelper.js", {
            "@octokit/core": {
                Octokit: MockOctokit
            }
        })
        const data = await githubHelper.readContent("/service/test-api.json", "master")
        expect(data).equals("xyz")
    })

    it("readContent with error", async function() {
        const githubHelper = await esmock("../../src/githubHelper.js", {})
        try {
            await githubHelper.readContent("/service/test-api.json", "master")
        } catch (e) {
            expect(e.message).equals("Not Found - https://docs.github.com/rest/repos/contents#get-repository-content")
        }
    })

    it("createUpdateContent with success with sha", async function() {
        const githubHelper = await esmock("../../src/githubHelper.js", {
            "@octokit/core": {
                Octokit: MockOctokit
            }
        })
        const response = await githubHelper.createUpdateContent("test-api.json", "test-api", {configValue: {}}, "abcd")
        expect(response.data).equals("xyz")
    })

    it("createUpdateContent with success with no sha", async function() {
        const githubHelper = await esmock("../../src/githubHelper.js", {
            "@octokit/core": {
                Octokit: MockOctokit
            }
        })
        const response = await githubHelper.createUpdateContent("test-api.json", "test-api", {configValue: {}})
        expect(response.data).equals("xyz")
    })
 })