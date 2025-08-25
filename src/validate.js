const REQUIRED_FIELDS = [
    "configValue",
    "configName",
    "configRegion",
    "configStatus"
]
const VALID_STATUSES = [
    "active",
    "inactive"
]

export default function validateConfiguration(config, fileName) {
    if (typeof config != "object") {
        console.error("Supplied configuration is not a valid JSON Object.")

        return false
    }

    for (const field of REQUIRED_FIELDS) {
        if (!config[field]) {
            console.error(`Configuration data: ${JSON.stringify(config)} is missing required field ${field}`)

            return false
        }
    }

    if (typeof config.configStatus != "string" || !VALID_STATUSES.includes(config.configStatus.toLowerCase())) {
        console.error(`Configuration data: ${JSON.stringify(config)} has invalid data for configStatus field.`)

        return false
    }

    if (typeof config.configValue != "string" && typeof config.configValue != "object") {
        console.error(`Configuration data: ${JSON.stringify(config)} has invalid data for configValue field.`)

        return false
    }

    if (typeof config.configValue === "string") {
        try {
            JSON.parse(config.configValue)
        } catch {
            console.error(`Configuration data: ${JSON.stringify(config)} contains invalid stringified JSON in the configValue field.`)

            return false
        }
    }

    if (typeof config.configName != "string") {
        console.error(`Configuration data: ${JSON.stringify(config)} has invalid data for configName field.`)

        return false
    }

    if (typeof config.configRegion != "string") {
        console.error(`Configuration data: ${JSON.stringify(config)} has invalid data for configRegion field.`)

        return false
    }

    if (config.configName != fileName) {
        console.error(`Configuration name: ${config.configName} is not the same as the file name: ${fileName}.`)

        return false
    }

    return true
}
