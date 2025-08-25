import { program } from "commander"
import validateConfiguration from "./validate.js"
import { readFile, readdir } from "node:fs/promises"
import requestHelper from "./requestHelper.js"
import generationHelper from "./generationHelper.js"
import validateService from "./validateService.js"

const CBR_DIR = "./routing"
const RUNTIME_CONFIG_DIR = "./service"

function setupProgram() {
    program
        .usage("[OPTIONS]...")
        .requiredOption("--mode <mode>", "The mode to run in are one of 'validate', 'validate-service', 'generate' or 'update'")
        .parse()
}

function modeIs(mode) {
    return program.getOptionValue("mode").toLowerCase().trim() === mode
}

/**
 * @param {string} changeList
 * @returns {object[]}
 */
function getConfigFilesFromChangeList(changeList) {
    if (process.env.JOB_NAME === "self-onboarding"){
        return changeList
        .match(/(\S+?)(?=\s|$)/g)
        .filter(path => path.endsWith(".json"))
        .filter(path => path.startsWith("RegisteredRoutes"))
        .map(path => { 
            return { type: path.match(/^(RegisteredRoutes)(?=\/)/g)[0], path: path } 
        })
    }else {
        return changeList
        .match(/(\S+?)(?=\s|$)/g)
        .filter(path => path.endsWith(".json"))
        .filter(path => path.startsWith("routing") || path.startsWith("service"))
        .map(path => { 
            return { type: path.match(/^(routing|service)(?=\/)/g)[0], path: path } 
        })
    }
}

/**
 * @returns {object[]}
 */
function getNewFiles() {
    if (!process.env.NEW_FILES) {
        return []
    }

    return getConfigFilesFromChangeList(process.env.NEW_FILES)
}

/**
 * @returns {object[]}
 */
function getUpdatedFiles() {
    if (!process.env.UPDATED_FILES) {
        return []
    }

    return getConfigFilesFromChangeList(process.env.UPDATED_FILES)
}

/**
 * @returns {object[]}
 */
function getRenamedFiles() {
    if (!process.env.RENAMED_FILES) {
        return []
    }

    return getConfigFilesFromChangeList(process.env.RENAMED_FILES)
}

async function getConfigurationFiles(basePath) {
    let configurationFiles = []
    for (const parentFolder of (await readdir(basePath))) {
        for (const file of (await readdir(`${basePath}/${parentFolder}`))) {
            if (file.endsWith(".json")) {
                configurationFiles.push(`${basePath}/${parentFolder}/${file}`)
            }
        }
    }

    return configurationFiles
}

async function validateConfigFile(configFile) {
    const config = JSON.parse(await readFile(configFile, { encoding: "utf-8" }))
    const fileName = configFile.match(/([\w\-]+)(?=\.json)/g)[0]
    if (!validateConfiguration(config, fileName)) {
        console.error(`Failed to validate config file: ${configFile}`)

        return false
    }

    return true
}

async function validateConfigurations(configurationFiles) {
    let errorOccurred = false
    for (const file of configurationFiles) {
        if (!(await validateConfigFile(file))) {
            errorOccurred = true
        }
    }

    return !errorOccurred
}

async function runValidation() {
    const configFiles = (await getConfigurationFiles(CBR_DIR))
        .concat(await getConfigurationFiles(RUNTIME_CONFIG_DIR))
    if (!(await validateConfigurations(configFiles))) {
        console.error("Configuration validation failed.")
        process.exit(2)
    }
}

async function runUpdate() {
    const modifiedFiles = getNewFiles().concat(getUpdatedFiles())
    for (const file of modifiedFiles) {
        console.log(`Processing file ${JSON.stringify(file)}`)
        if (await requestHelper.isNewConfig(file)) {
            await requestHelper.postConfig(file)
        } else {
            await requestHelper.putConfig(file)
        }
    }
}

async function runServiceValidation() {
    const modifiedFiles = getNewFiles().concat(getUpdatedFiles()).concat(getRenamedFiles())
    for (const file of modifiedFiles) {
        let isValid = await validateService.validateService(file)
        if (!isValid) {
            console.error("\x1b[31m","Service JSON validation failed.")
            process.exit(2)
        }else console.log("Service JSON validation successful.")
    }
}

async function runGeneration() {
    const modifiedFiles = getNewFiles().concat(getUpdatedFiles()).concat(getRenamedFiles())
    for (const file of modifiedFiles) await generationHelper.processFile(file)
}

(async () => {
    setupProgram()
    try {
        if (modeIs("validate")) {
            await runValidation()
        } else if (modeIs("update")) {
            await runUpdate()
        } else if (modeIs("validate-service")) {
            await runServiceValidation()
        } else if (modeIs("generate")) {
            await runGeneration()
        } else {
            console.error("Invalid mode.")
            process.exit(-1)
        }
    } catch (err) {
        console.error(`An unexpected error occurred: ${err}`)
        process.exit(-1)
    }
})()
