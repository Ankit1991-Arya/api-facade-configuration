import { expect } from "chai";
import Sinon from "sinon";
import fsFunctions from "node:fs/promises"
import generationHelper from "../../src/generationHelper.js"
import githubHelper from "../../src/githubHelper.js";

function createGitHubStub(files){
    let githubStub = Sinon.stub(githubHelper, "readContent").callsFake(function(path, branch){
        if(path == "./service/sandbox") return Promise.resolve(files)
    })
    return githubStub
}

describe("generation Helper", function() {
    it("Process file with route status off", async function(){
        let file = {
            type: "RegisteredRoutes",
            path: "RegisteredRoutes/sandbox/test-service.json"
        }
        const testFileContent = {
            "serviceName": "test-service",
            "routeStatus": "Off",
            "serviceStatus": "New",
            "upstreamURL": "http://yahoo.com/",
            "regex": [
                "/request-contact-member"
            ],
            "plugins": {}
        }
        let fsStub = Sinon.stub(fsFunctions, "readFile").callsFake(function(filePath, encoding){
            if(filePath == "RegisteredRoutes/sandbox/test-service.json") return Promise.resolve(JSON.stringify(testFileContent))
        })
        let gitFiles = [{name: "sandbox-test-service.json"}, {name: "sandbox-test-api.json"}]
        let gitStub = createGitHubStub(gitFiles)
        let gitHubCreateUpdateStub = Sinon.stub(githubHelper, "createUpdateContent").callsFake(function(path, data, payload, sha){
            return Promise.resolve(true)
        })
        await generationHelper.processFile(file)
        expect(fsStub.calledOnce).to.be.true;
        expect(gitStub.calledOnce).to.be.true;
        expect(gitHubCreateUpdateStub.calledOnce).to.be.true;
        fsFunctions.readFile.restore()
        githubHelper.readContent.restore()
        githubHelper.createUpdateContent.restore()
    })

    it("Process file with route status on", async function(){
        let file = {
            type: "RegisteredRoutes",
            path: "RegisteredRoutes/sandbox/test-service.json"
        }
        const testFileContent = {
            "serviceName": "test-service",
            "routeStatus": "On",
            "serviceStatus": "New",
            "regex": [
                "/request-contact-member"
            ],
            "regexPriority" : 10,
            "upstreamURL": "http://yahoo.com/",
            "plugins": {
                "multivector-ratelimiting" : true
            }
        }
        let fsStub = Sinon.stub(fsFunctions, "readFile").callsFake(function(filePath, encoding){
            if(filePath == "RegisteredRoutes/sandbox/test-service.json") return Promise.resolve(JSON.stringify(testFileContent))
        })
        let githubStub = Sinon.stub(githubHelper, "readContent").callsFake(function(path, branch){
            if(path == "./service/sandbox/sandbox-test-api.json") return Promise.resolve({sha: "xyz"})
        })
        let githubStubCreateUpload = Sinon.stub(githubHelper, "createUpdateContent").callsFake(function(path, branch){
            return Promise.resolve(true)
        })
        await generationHelper.processFile(file)
        expect(fsStub.calledOnce).to.be.true;
        expect(githubStub.calledOnce).to.be.true;
        expect(githubStubCreateUpload.calledOnce).to.be.true;
        fsFunctions.readFile.restore()
        githubHelper.readContent.restore()
        githubHelper.createUpdateContent.restore()
    })
})