import fs from "node:fs/promises"
import githubHelper from "./githubHelper.js"

const PLUGIN_MASTER_PATH = "./RegisteredRoutes/pluginsMaster.json"
const SERVICE_FOLDER_PATH = "./service"
const PARAM_LIST = ["serviceName", "serviceStatus", "routeStatus", "upstreamURL", "regex", "regexPriority", "plugins", "serviceProtocol", "serviceReadTimeout", "serviceWriteTimeout", "serviceConnectTimeout"]

async function readFiles(environment, serviceStatus, serviceName){
    let folderPath = SERVICE_FOLDER_PATH + "/" + environment
    try {
        let data = await githubHelper.readContent(folderPath, "master")
        let files = data.map(file => file.name);

        if (serviceStatus.toLowerCase() == "updated") {
            let index = files.indexOf(serviceName)
            if (index > -1) {
                files.splice(index, 1)
            }
        }
        return files
        
    }catch(e){
        console.error("\x1b[31m", "Folder does not exist: ", folderPath)
        return []
    }
}

async function readRegexFromFile(filePath) {
    try{
        let data = await githubHelper.readContent(filePath, "master")
        let content = JSON.parse(Buffer.from(data.content, 'base64').toString())

        let configValue = JSON.parse(content.configValue)
        let allEnvRequest = configValue["requests"].filter(({ env }) => env === '_all')[0]
        
        let regexCommand = allEnvRequest["commands"].filter(({data}) => Array.isArray(data["paths"]))[0]
        let fileRegex = regexCommand["data"]["paths"]
        return fileRegex
    }catch(e){
        console.error("\x1b[31m", "File does not exist: ", filePath)
        return []
    }
}

async function validateServiceNameRegex(environment, serviceStatus, serviceName, regex, plugins) {
    const files = await readFiles(environment, serviceStatus, serviceName)
    if (files.length > 0) {
        for (const file of files) {
            if (serviceName == file) {
                console.error("\x1b[31m", "Duplicate service name: ", serviceName)
                return false
            }
    
            let filePath = SERVICE_FOLDER_PATH + "/" + environment + "/" + file
    
            if (filePath.endsWith(".json")) {
                let fileRegex = await readRegexFromFile(filePath)
                if (fileRegex.length > 0) {
                    for (const regexElement of regex){
                        if (fileRegex.includes(regexElement)) {
                            console.error("\x1b[31m", "Duplicate regular expression: ", regexElement)
                            return false
                        }
                    }
                }
            }
        }
        return await validatePlugin(plugins)
    }else return false
}

async function validatePlugin(plugins) {
    let facadePlugins = JSON.parse(await fs.readFile(PLUGIN_MASTER_PATH, { encoding: "utf-8" }))
    
    for(const plugin in plugins) {
        if (!facadePlugins.includes(plugin)) {
            console.error("\x1b[31m", "Invalid Plugin name: ", plugin)
            return false
        }
    }
    
    return true
}

async function checkValidParams(serviceData){
    const keys = Object.keys(serviceData)
    for (const key of keys) {
        if (!PARAM_LIST.includes(key)) {
            console.error("\x1b[31m", "Invalid key: ", key)
            return false
        }
    }
    return true
}

async function validServiceJSON(serviceData, filePath){
    let fileNameWithJSON = filePath.toString().split("/")[2]
    let fileName = fileNameWithJSON.toString().split(".")[0]
    if (!serviceData.serviceName || serviceData.serviceName !== fileName) {
        console.error("\x1b[31m", "File does not contain service name or file name is not identical to service name")
        return false
    }
    if (!serviceData.serviceStatus || !(["new", "updated"].includes(serviceData.serviceStatus.toLowerCase()))) {
        console.error("\x1b[31m", "File does not contain service status New/Updated")
        return false
    }
    if (!serviceData.routeStatus || !(["on", "off"].includes(serviceData.routeStatus.toLowerCase()))) {
        console.error("\x1b[31m", "File does not contain route status On/Off")
        return false
    }
    if (!serviceData.upstreamURL || serviceData.upstreamURL.trim().length == 0 || /\s/.test(serviceData.upstreamURL)) {
        console.error("\x1b[31m", "File does not contain upstream URL or its empty or might containing space")
        return false
    }
    const emptyString = (element) => element.trim().length === 0;
    if (!serviceData.regex || !Array.isArray(serviceData.regex) || !serviceData.regex.length || serviceData.regex.some(emptyString)) {
        console.error("\x1b[31m", "File does not contain regex, its not an array, its empty or one of regex path is empty")
        return false
    }
    if(serviceData.regexPriority && !Number.isInteger(serviceData.regexPriority)){
        console.error("\x1b[31m", "Regex priority in file is not an integer")
        return false
    }
    if(serviceData.serviceProtocol && !(["http", "https"].includes(serviceData.serviceProtocol.toLowerCase()))){
        console.error("\x1b[31m", "Protocol in file is not HTTP/HTTPS")
        return false
    }
    if(serviceData.serviceReadTimeout && (!Number.isInteger(serviceData.serviceReadTimeout) || serviceData.serviceReadTimeout < 60000 || serviceData.serviceReadTimeout > 300000)){
        console.error("\x1b[31m", "Service read timeout in file is not an integer or less than 1 minute or more than 5 minutes")
        return false
    }
    if(serviceData.serviceWriteTimeout && (!Number.isInteger(serviceData.serviceWriteTimeout) || serviceData.serviceWriteTimeout < 60000 || serviceData.serviceWriteTimeout > 300000)){
        console.error("\x1b[31m", "Service write timeout in file is not an integer or less than 1 minute or more than 5 minutes")
        return false
    }
    if(serviceData.serviceConnectTimeout && (!Number.isInteger(serviceData.serviceConnectTimeout) || serviceData.serviceConnectTimeout < 60000 || serviceData.serviceConnectTimeout > 300000)){
        console.error("\x1b[31m", "Service connect timeout in file is not an integer or less than 1 minute or more than 5 minutes")
        return false
    }
    return true
}

async function validateService(file) {
    console.log(`Processing file ${JSON.stringify(file)}`)
    let environment = file.path.match(/(?<=\/)(.+?)(?=\/)/g)[0]
    let serviceData = JSON.parse(await fs.readFile(file.path, { encoding: "utf-8" }))
    if(serviceData.configType !== "global_plugin"){
        if (!await checkValidParams(serviceData)) return false
        if (!await validServiceJSON(serviceData, file.path)) return false

        let newServiceName = environment + "-" + serviceData.serviceName + ".json"
        return await validateServiceNameRegex(environment, serviceData.serviceStatus, newServiceName, serviceData.regex, serviceData.plugins)
    }
    return true
}

export default {
    validateService
}