import axios from "axios"
import getConfigurationValue from "./configurationHelper.js"
import fetchAccessToken from "./authorizationHelper.js"
import { readFile } from "node:fs/promises"

const SERVICE_URIS = {
    routing: "/api-facade-services/v1/tenant-based-routing/tbr",
    service: "/api-facade-services/v1/route/route-config"
}

async function getEnvironmentValues(configFilePath) {
    const environment = configFilePath.match(/(?<=\/)(.+?)(?=\/)/g)[0]
    const accessToken = await fetchAccessToken(environment)
    const endpoint = await getConfigurationValue(`${environment}.json`, "environmentUrl")

    return {
        accessToken: accessToken,
        endpoint: endpoint
    }
}

async function parseFile(path) {
    return JSON.parse((await readFile(path, { encoding: "utf-8" })))
}

function logFailedRequest(err) {
    console.log("Request failed. Logging request/response info:")
    console.log("======================== REQUEST DATA ================================")
    console.log(err.response.request._header)
    console.log("======================== RESPONSE DATA ================================")
    console.log("STATUS: %d CONTENT: %s headers: %s data: %s", err.response.status, err.response.statusText, err.response.headers, err.response.data)
}

async function postConfig(configFile) {
    const environmentData = await getEnvironmentValues(configFile.path)
    const configData = await parseFile(configFile.path)
    console.log(`POSTING config data ${JSON.stringify(configData)}`)

    try {
        await axios.post(
            `${environmentData.endpoint}${SERVICE_URIS[configFile.type]}`,
            configData,
            { headers: { Authorization: `Bearer ${environmentData.accessToken}` } }
        )
    } catch (err) {
        if (err.response) {
            logFailedRequest(err)
        }
    }

}

async function putConfig(configFile) {
    const environmentData = await getEnvironmentValues(configFile.path)
    const configData = await parseFile(configFile.path)
    console.log(`PUTTING config data ${JSON.stringify(configData)}`)

    try {
        await axios.put(
            `${environmentData.endpoint}${SERVICE_URIS[configFile.type]}`,
            configData,
            { headers: { Authorization: `Bearer ${environmentData.accessToken}` } }
        )
    } catch (err) {
        if (err.response) {
            logFailedRequest(err)
        }
    }
}

async function isNewConfig(configFile) {
    const environmentData = await getEnvironmentValues(configFile.path)
    const configData = await parseFile(configFile.path)
    const configName = configData.configName

    try {
        await axios.get(
            `${environmentData.endpoint}${SERVICE_URIS[configFile.type]}?configname=${configName}`,
            { headers: { Authorization: `Bearer ${environmentData.accessToken}` } }
        )

        return false
    } catch (err) {
        if (err.response) {
            if (err.response.status === 404) {
                return true
            }
        }

        logFailedRequest(err)
        throw err
    }
}

export default {
    postConfig,
    putConfig,
    isNewConfig
}
