import { readFile } from "node:fs/promises"

const CONF_DIRECTORY = "./conf"

export default async function getConfigurationValue(fileName, configurationKey) {
    return JSON.parse((await readFile(`${CONF_DIRECTORY}/${fileName}`, {encoding: "utf-8"})))[configurationKey]
}
