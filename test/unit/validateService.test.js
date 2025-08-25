import { expect } from "chai";
import Sinon from "sinon";
import validateService from "../../src/validateService.js"
import fsFunctions from "node:fs/promises"
import githubHelper from "../../src/githubHelper.js";

describe("validateService", function() {
    let file
    this.beforeEach(() => {
        file = {
            type: "RegisteredRoutes",
            path: "RegisteredRoutes/sandbox/test-service.json"
        }
    })

    function createFsStub(testFileContent){
        return Sinon.stub(fsFunctions, "readFile").callsFake(function(filePath, encoding){
            let pluginsMaster = JSON.stringify(["acd-cluster-routing", "multivector-ratelimiting"])
            if(filePath == "RegisteredRoutes/sandbox/test-service.json") return Promise.resolve(JSON.stringify(testFileContent))
            if(filePath == "./RegisteredRoutes/pluginsMaster.json") return Promise.resolve(pluginsMaster)
        })
    }

    function createGitHubStub(gitFiles){
        return Sinon.stub(githubHelper, "readContent").callsFake(function(path, branch){
            let configValue = {
                "requests": [
                    {
                        "env": "sandbox",
                        "commands": [
                            {
                                "description": "Standard Service for test API",
                                "url": "http://localhost:8001/services/test-api-service",
                                "verb": "PUT",
                                "data": {
                                    "name": "test-api-service",
                                    "url": "https://outbound-speed-to-lead-na1.dev.niceincontact.com/",
                                    "id": "c74ce1ce-cc7f-4cd9-9111-bdc650214e05"
                                }
                            },
                            {
                                "description": "Virtual upstream object for test API Service",
                                "url": "http://localhost:8001/upstreams/",
                                "verb": "POST",
                                "data": {
                                    "id": "a6993ea8-3d49-4d56-b2c1-59f02293c780",
                                    "name": "test-api-upstream"
                                }
                            },
                            {
                                "description": "Target for test API upstream object",
                                "url": "http://localhost:8001/upstreams/test-api-upstream/targets/",
                                "verb": "POST",
                                "data": {
                                    "target": "outbound-speed-to-lead-na1.dev.niceincontact.com:443"
                                }
                            }
                        ]
                    },
                    {
                        "env": "_all",
                        "commands": [
                            {
                                "description": "Standard Route for test API",
                                "url": "http://localhost:8001/routes/test-api-route",
                                "verb": "PUT",
                                "data": {
                                    "name": "test-api-route",
                                    "preserve_host": false,
                                    "strip_path": false,
                                    "paths": [
                                        "/outbound-detail-record",
                                        "/request-contacts",
                                        "/contacts/queue",
                                        "/health-check"
                                    ],
                                    "regex_priority": -1,
                                    "service": {
                                        "name": "test-api-service"
                                    },
                                    "id": "39f0dd17-57bb-46d3-8564-2c272f870a40"
                                }
                            },
                            {
                                "description": "Assign token-validate plugin",
                                "url": "http://localhost:8001/plugins/e8ab0129-c979-4f0f-94ed-7206c2f8bb63",
                                "verb": "PUT",
                                "data": {
                                    "name": "token-validate",
                                    "route": {
                                        "name": "test-api-route"
                                    }
                                }
                            }
                        ]
                    }
                ]
            }
            let payload = {
                "configName": "sandbox-test-api",
                "configRegion": "us-west-2",
                "configStatus": "active",
                "configValue": JSON.stringify(configValue)
            }
            let data = {content : Buffer.from(JSON.stringify(payload)).toString("base64")}
            if(path == "./service/sandbox") return Promise.resolve(gitFiles)
            if(path == "./service/sandbox/sandbox-test-api.json") return Promise.resolve(data)
        })
    }

    it("service JSON is invalid with serviceName", async function() {
        const testFileContent = {
            "serviceNamee": "test-service"
        } 
        const fsStub = createFsStub(testFileContent)
        const isValid = await validateService.validateService(file)
        expect(fsStub.calledOnce).to.be.true;
        expect(isValid).equals(false)
        fsFunctions.readFile.restore()
    })

    it("service JSON is invalid with invalid service status", async function() {
        const testFileContent = {
            "serviceName": "test-service",
            "serviceStatus": "neww"
        } 
        const fsStub = createFsStub(testFileContent)
        const isValid = await validateService.validateService(file)
        expect(fsStub.calledOnce).to.be.true;
        expect(isValid).equals(false)
        fsFunctions.readFile.restore()
    })

    it("service JSON is invalid with invalid route status", async function() {
        const testFileContent = {
            "serviceName": "test-service",
            "routeStatus": "Onn",
            "serviceStatus": "New"
        } 
        const fsStub = createFsStub(testFileContent)
        const isValid = await validateService.validateService(file)
        expect(fsStub.calledOnce).to.be.true;
        expect(isValid).equals(false)
        fsFunctions.readFile.restore()
    })

    it("service JSON is invalid with no upstreamURL", async function() {
        const testFileContent = {
            "serviceName": "test-service",
            "routeStatus": "On",
            "serviceStatus": "New"
        } 
        const fsStub = createFsStub(testFileContent)
        const isValid = await validateService.validateService(file)
        expect(fsStub.calledOnce).to.be.true;
        expect(isValid).equals(false)
        fsFunctions.readFile.restore()
    })

    it("service JSON is invalid with no regex priority", async function() {
        const testFileContent = {
            "serviceName": "test-service",
            "routeStatus": "On",
            "serviceStatus": "New",
            "upstreamURL": "http://yahoo.com/"
        } 
        const fsStub = createFsStub(testFileContent)
        const isValid = await validateService.validateService(file)
        expect(fsStub.calledOnce).to.be.true;
        expect(isValid).equals(false)
        fsFunctions.readFile.restore()
    })

    it("service JSON is invalid with no regex array", async function() {
        const testFileContent = {
            "serviceName": "test-service",
            "routeStatus": "On",
            "serviceStatus": "New",
            "upstreamURL": "http://yahoo.com/",
            "regexPriority" : 10,
            "regex": {}
        } 
        const fsStub = createFsStub(testFileContent)
        const isValid = await validateService.validateService(file)
        expect(fsStub.calledOnce).to.be.true;
        expect(isValid).equals(false)
        fsFunctions.readFile.restore()
    })

    it("service JSON is invalid with duplicate service name", async function() {
        const testFileContent = {
            "serviceName": "test-service",
            "routeStatus": "On",
            "serviceStatus": "New",
            "regex": [
                "/apis"
            ],
            "regexPriority" : 10,
            "upstreamURL": "http://yahoo.com/",
            "plugins": {
                "multivector-ratelimiting" : true
            }
        }
        let gitFiles = [{name: "sandbox-test-service.json"}, {name: "sandbox-test-api.json"}]
        const fsStub = createFsStub(testFileContent)
        const gitStub = createGitHubStub(gitFiles)
        const isValid = await validateService.validateService(file)
        expect(fsStub.calledOnce).to.be.true;
        expect(gitStub.calledOnce).to.be.true;
        expect(isValid).equals(false)
        fsFunctions.readFile.restore()
        githubHelper.readContent.restore()
    })

    it("service JSON is invalid with duplicate regex", async function() {
        const testFileContent = {
            "serviceName": "test-service",
            "routeStatus": "On",
            "serviceStatus": "New",
            "regex": [
                "/request-contacts"
            ],
            "regexPriority" : 10,
            "upstreamURL": "http://yahoo.com/",
            "plugins": {
                "multivector-ratelimiting" : true
            }
        }
        let gitFiles = [{name: "sandbox-test-api.json"}]
        const fsStub = createFsStub(testFileContent)
        const gitStub = createGitHubStub(gitFiles)
        const isValid = await validateService.validateService(file)
        expect(fsStub.calledOnce).to.be.true;
        expect(gitStub.calledTwice).to.be.true;
        expect(isValid).equals(false)
        fsFunctions.readFile.restore()
        githubHelper.readContent.restore()
    })

    it("service JSON is invalid with invalid plugin name", async function() {
        const testFileContent = {
            "serviceName": "test-service",
            "routeStatus": "On",
            "serviceStatus": "New",
            "regex": [
                "/request-contact"
            ],
            "regexPriority" : 10,
            "upstreamURL": "http://yahoo.com/",
            "plugins": {
                "newPlugin" : true
            }
        }
        let gitFiles = [{name: "sandbox-test-api.json"}]
        const fsStub = createFsStub(testFileContent)
        const gitStub = createGitHubStub(gitFiles)
        const isValid = await validateService.validateService(file)
        expect(fsStub.calledTwice).to.be.true;
        expect(gitStub.calledTwice).to.be.true;
        expect(isValid).equals(false)
        fsFunctions.readFile.restore()
        githubHelper.readContent.restore()
    })

    it("service JSON is invalid with invalid extra parameter", async function() {
        const testFileContent = {
            "serviceName": "test-service",
            "routeStatus": "On",
            "serviceStatus": "New",
            "regex": [
                "/request-contact"
            ],
            "regexPriority" : 10,
            "upstreamURL": "http://yahoo.com/",
            "extraParam": "extra"
        }
        const fsStub = createFsStub(testFileContent)
        const isValid = await validateService.validateService(file)
        expect(fsStub.calledOnce).to.be.true;
        expect(isValid).equals(false)
        fsFunctions.readFile.restore()
    })

    it("service JSON is invalid with invalid protocol", async function() {
        const testFileContent = {
            "serviceName": "test-service",
            "routeStatus": "On",
            "serviceStatus": "New",
            "regex": [
                "/request-contact"
            ],
            "regexPriority" : 10,
            "upstreamURL": "http://yahoo.com/",
            "protocol": "httpss"
        }
        const fsStub = createFsStub(testFileContent)
        const isValid = await validateService.validateService(file)
        expect(fsStub.calledOnce).to.be.true;
        expect(isValid).equals(false)
        fsFunctions.readFile.restore()
    })


    it("service JSON is invalid with invalid service connect timeout", async function() {
        const testFileContent = {
            "serviceName": "test-service",
            "routeStatus": "On",
            "serviceStatus": "New",
            "regex": [
                "/request-contact"
            ],
            "regexPriority" : 10,
            "upstreamURL": "http://yahoo.com/",
            "serviceConnectTimeout": 1000
        }
        const fsStub = createFsStub(testFileContent)
        const isValid = await validateService.validateService(file)
        expect(fsStub.calledOnce).to.be.true;
        expect(isValid).equals(false)
        fsFunctions.readFile.restore()
    })


    it("service JSON is invalid with invalid service write timeout", async function() {
        const testFileContent = {
            "serviceName": "test-service",
            "routeStatus": "On",
            "serviceStatus": "New",
            "regex": [
                "/request-contact"
            ],
            "regexPriority" : 10,
            "upstreamURL": "http://yahoo.com/",
            "serviceWriteTimeout": 1000
        }
        const fsStub = createFsStub(testFileContent)
        const isValid = await validateService.validateService(file)
        expect(fsStub.calledOnce).to.be.true;
        expect(isValid).equals(false)
        fsFunctions.readFile.restore()
    })


    it("service JSON is invalid with invalid service read timeout", async function() {
        const testFileContent = {
            "serviceName": "test-service",
            "routeStatus": "On",
            "serviceStatus": "New",
            "regex": [
                "/request-contact"
            ],
            "regexPriority" : 10,
            "upstreamURL": "http://yahoo.com/",
            "serviceReadTimeout": 1000
        }
        const fsStub = createFsStub(testFileContent)
        const isValid = await validateService.validateService(file)
        expect(fsStub.calledOnce).to.be.true;
        expect(isValid).equals(false)
        fsFunctions.readFile.restore()
    })

    it("service JSON is valid with service status is updated", async function() {
        const testFileContent = {
            "serviceName": "test-service",
            "routeStatus": "On",
            "serviceStatus": "updated",
            "regex": [
                "/request-contact-member"
            ],
            "regexPriority" : 10,
            "upstreamURL": "http://yahoo.com/",
            "plugins": {
                "multivector-ratelimiting" : true
            }
        }
        let gitFiles = [{name: "sandbox-test-service.json"},{name: "sandbox-test-api.json"}]
        const fsStub = createFsStub(testFileContent)
        const gitStub = createGitHubStub(gitFiles)
        const isValid = await validateService.validateService(file)
        expect(fsStub.calledTwice).to.be.true;
        expect(gitStub.calledTwice).to.be.true;
        expect(isValid).equals(true)
        fsFunctions.readFile.restore()
        githubHelper.readContent.restore()
    })
}) 