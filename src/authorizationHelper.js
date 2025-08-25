import axios from "axios"
import getConfigurationValue from "./configurationHelper.js"

const accessTokens = {}

export default async function fetchAccessToken(environment) {
    if (accessTokens[environment]) {
        return accessTokens[environment]
    }

    const endpoint = await getConfigurationValue(`${environment}.json`, "authEndpoint")
    const response = await axios.post(
        endpoint,
        {
            accessKeyId: process.env[`${environment.toUpperCase().replace("-", "_")}_ACCESS_KEY_ID`],
            accessKeySecret: process.env[`${environment.toUpperCase().replace("-", "_")}_ACCESS_KEY_SECRET`]
        }
    )

    const token = response.data.access_token
    accessTokens[environment] = token

    return token
}
