import { v4 as uuidv4 } from 'uuid';
import fsFunctions from "node:fs/promises"
import getConfigurationValue from "./configurationHelper.js"
import githubHelper from "./githubHelper.js"

const DEFUALT_PLUGINS = ["apifacade-prometheus", "telemetry-services", "token-validate"]

const SERVICES_URL = "http://localhost:8001/services/"
const UPSTREAM_URL = "http://localhost:8001/upstreams/"
const PLUGINS_URL = "http://localhost:8001/plugins/"
const ROUTES_URL = "http://localhost:8001/routes/"

const UPSTREAM_REGEX = /^(http|https):\/\/(?:[^@\/\n]+@)?(?:www\.)?([^:\/\n]+):?(\d+)?/g

function createService(serviceData) {
    let serviceCommand = {}, data = {}

    data["name"] = serviceData["serviceName"]
    data["url"] = serviceData["upstreamURL"]
    data["id"] = uuidv4()
    if(serviceData["serviceReadTimeout"]){
        data["read_timeout"] = serviceData["serviceReadTimeout"]
    }
    if(serviceData["serviceWriteTimeout"]){
        data["write_timeout"] = serviceData["serviceWriteTimeout"]
    }
    if(serviceData["serviceReadTimeout"]){
        data["connect_timeout"] = serviceData["serviceConnectTimeout"]
    }
    if(serviceData["serviceProtocol"]){
        data["protocol"] = serviceData["serviceProtocol"]
    }

    serviceCommand["description"] = "Standard Service for " + serviceData["serviceName"]
    serviceCommand["url"] = SERVICES_URL + serviceData["serviceName"]
    serviceCommand["verb"] = "PUT"
    serviceCommand["data"] = data

    return serviceCommand
}

function createVirtualUpstream(serviceData) {
    let virtualUpstream = {}, data = {}

    virtualUpstream["description"] = "Virtual upstream object for " + serviceData["serviceName"]
    virtualUpstream["url"] = UPSTREAM_URL
    virtualUpstream["verb"] = "POST"
    data["name"] = serviceData["serviceName"] + "-upstream"
    virtualUpstream["data"] = data

    return virtualUpstream
}

function createTarget(serviceData){
    let target = {}, data = {}, port = 443

    let matches = [...serviceData["upstreamURL"].matchAll(UPSTREAM_REGEX)]
    let protocol = matches.map(m => m[1])[0]
    if(protocol == "http"){
        port = matches.map(m => m[3])[0] ? matches.map(m => m[3])[0] : 80
    }
    
    data["target"] = matches.map(m => m[2])[0] + ":" + port

    target["description"] = "Target group for " + serviceData["serviceName"] + "-upstream object"
    target["url"] = UPSTREAM_URL + serviceData["serviceName"] + "-upstream/targets"
    target["verb"] = "POST"
    target["data"] = data

    return target
}

function createPlugin(pluginName, serviceData){
    let plugin = {}, data = {}, route = {}

    route["name"] = serviceData["serviceName"] + "-route-public"

    data["name"] = pluginName
    data["route"] = route

    plugin["description"] = "Assign " + pluginName + " plugin"
    plugin["url"] =  PLUGINS_URL + uuidv4()
    plugin["verb"] = "PUT"
    plugin["data"] = data

    return plugin
}

function createAllPlugins(serviceData){
    let finalPlugins = {}

    DEFUALT_PLUGINS.forEach(function(plugin) {
        if (serviceData["plugins"][plugin] != false){
            finalPlugins[plugin] = true
        }
    });

    for (const plugin in serviceData["plugins"]){
        if(serviceData["plugins"][plugin] && !finalPlugins[plugin]){
            finalPlugins[plugin] = true
        }
    }

    let pluginCommands = []
    for (const plugin in finalPlugins){
        let pluginObject = createPlugin(plugin, serviceData)
        pluginCommands.push(pluginObject)
    }
    return pluginCommands
}

function createRouteCommand(serviceData){
    let route = {}, data = {}, service = {}

    route["description"] = "Public route for " + serviceData["serviceName"] + " route"
    route["url"] =  ROUTES_URL + serviceData["serviceName"] + "-route-public"
    route["verb"] = "PUT"

    service["name"] = serviceData["serviceName"]
    
    data["name"] = serviceData["serviceName"] + "-route-public"
    data["paths"] = serviceData["regex"]
    if (serviceData["regexPriority"]){
        data["regex_priority"] = serviceData["regexPriority"]
    }else data["regex_priority"] = 10
    data["preserve_host"] = false
    data["strip_path"] = false
    data["service"] = service
    data["id"] = uuidv4()

    route["data"] = data
    return route
}

function createAll(serviceData){
    let allObject = {}, commands = []
    allObject["env"] = "_all"

    let routeCommand = createRouteCommand(serviceData)
    let pluginCommands = createAllPlugins(serviceData)

    commands.push(routeCommand)
    allObject["commands"] = commands.concat(pluginCommands)

    return allObject
}

function createCommands(serviceData, environment){
    let commands = []
    let serviceCommand = createService(serviceData)
    let virtualUpstream = createVirtualUpstream(serviceData)
    let target = createTarget(serviceData)

    commands.push(serviceCommand)
    commands.push(virtualUpstream)
    commands.push(target)

    return commands
}

function createRequests(serviceData, environment){
    let requests = [], requestEnvObject = {}
    let requestObject = createAll(serviceData)

    let changedEnv = environment
    if (environment == "prod-na1") {
        changedEnv = "prod-oregon"
    }
    requestEnvObject["env"] = changedEnv
    requestEnvObject["commands"] = createCommands(serviceData, environment)
    requests.push(requestEnvObject)
    requests.push(requestObject)
    
    return requests
}

async function createPayload(serviceData, environment, serviceConfigStatus) {
    let payload = {}, config = {}
    let requests = createRequests(serviceData, environment)

    payload["configName"] = environment + "-" + serviceData["serviceName"]
    payload["configRegion"] = await getConfigurationValue(`${environment}.json`, "region")
    payload["configType"] = "service"
    payload["configStatus"] = serviceConfigStatus
    config["requests"] = requests
    payload["configValue"] = JSON.stringify(config)
    
    return payload
}

async function readFileData(path){
    try{
        let data = await githubHelper.readContent(path, process.env.BRANCH_NAME)
        return data
    }catch(e){
        console.error("\x1b[31m", "File does not exist: ", path)
        return null
    }
}

async function createGlobalPluginPayload(serviceData, environment, existingUUID){
    let payload = {}, config = {}, dataObject = {}, requestObject = {}
    payload["description"] = "Global plugin apifacade-cors"
    let uuid = existingUUID ? existingUUID : uuidv4()
    payload["url"] = PLUGINS_URL + uuid
    payload["verb"] = "PUT"
    let data = {}
    data["name"] = "apifacade-cors"
    data["enabled"] = true
    data["config"] = {
        "origins": serviceData["apifacade-cors-config"]["origins"],
        "methods": serviceData["apifacade-cors-config"]["methods"],
        "headers": serviceData["apifacade-cors-config"]["headers"],
        "exposed_headers": serviceData["apifacade-cors-config"]["exposed_headers"],
        "max_age": serviceData["apifacade-cors-config"]["max_age"],
        "credentials": serviceData["apifacade-cors-config"]["credentials"],
        "preflight_continue": serviceData["apifacade-cors-config"]["preflight_continue"]
    }
    payload["data"] = data
    dataObject["requests"] = []
    requestObject["env"] = "_all"
    requestObject["commands"] = []
    requestObject["commands"].push(payload)
    dataObject["requests"].push(requestObject)
    config["configName"] = environment + "-global"
    config["configRegion"] = await getConfigurationValue(`${environment}.json`, "region")
    config["configType"] = "service"
    config["configStatus"] = "active"
    config["configValue"] = JSON.stringify(dataObject)
    return config
}

async function processFile(file) {
    console.log(`Processing file ${JSON.stringify(file)}`)
    let environment = file.path.match(/(?<=\/)(.+?)(?=\/)/g)[0]
    let serviceData = JSON.parse(await fsFunctions.readFile(file.path, { encoding: "utf-8" }))
    let serviceConfigStatus, payload, path, serviceName, sha, existingUUID
    if (serviceData.configType === "global_plugin"){
        path = "service/" + environment + "/" + environment + "-global.json"
        serviceName = environment + "-global-cors"
        let data = await readFileData(path)
        sha = data ? data["sha"] : null
        let content = data ? JSON.parse(Buffer.from(data.content, 'base64').toString()) : null
        if (content && content.configValue){
            let configValue = JSON.parse(content.configValue)
            let allEnvRequest = configValue["requests"].filter(({ env }) => env === '_all')[0]
            let pluginCommand = allEnvRequest["commands"][0]
            console.log(pluginCommand["url"])
            existingUUID = pluginCommand["url"].split("/").pop()
            console.log(existingUUID)
        }
        payload = await createGlobalPluginPayload(serviceData, environment, existingUUID)
    }else{
        if (serviceData.routeStatus.toLowerCase() === "on") {
            serviceConfigStatus = "active"
        }else if (serviceData.routeStatus.toLowerCase() === "off" && (serviceData.serviceStatus.toLowerCase() === "new" || serviceData.serviceStatus.toLowerCase() === "updated")) {
            serviceConfigStatus = "inactive"
        }
        payload = await createPayload(serviceData, environment, serviceConfigStatus)
        path = "service/" + environment + "/" + environment + "-" + serviceData["serviceName"] + ".json"
        serviceName = serviceData["serviceName"]
        let data = await readFileData(path)
        sha = data ? data["sha"] : null
    }
    
    await githubHelper.createUpdateContent(path, serviceName, payload, sha)
}

export default {
    processFile
}