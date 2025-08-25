import { Octokit } from "@octokit/core";
const octokit = new Octokit({
    auth: process.env.GITHUB_API_KEY
  })

const OWNER = "inContact"
const REPOSITORY = "api-facade-configuration"
const GITHUB_API_VERSION = {
  'X-GitHub-Api-Version': '2022-11-28'
}

async function readContent(contentPath, branch){
    let path = "GET /repos/"+ OWNER + "/" + REPOSITORY +"/contents/" + contentPath 
    let queryArgument = "?ref=" + branch
    let readPath = path + queryArgument
    
    let requestObject = {
        owner: OWNER,
        repo: REPOSITORY,
        path: contentPath,
        headers: GITHUB_API_VERSION
      }
    const response = await octokit.request(readPath, requestObject)
    return response.data
}

async function createUpdateContent(path, serviceName, payload, sha) {
    let repoPath = "PUT /repos/"+ OWNER +"/"+ REPOSITORY +"/contents/" + path
    
    let requestObject = {
        owner: OWNER,
        repo: REPOSITORY,
        path: path,
        message: serviceName + ' commit message',
        content: Buffer.from(JSON.stringify(payload, null, 4)).toString('base64'),
        branch: process.env.BRANCH_NAME,
        headers: GITHUB_API_VERSION
    }

    if (sha) requestObject["sha"] = sha
    
    return await octokit.request(repoPath, requestObject)
}

export default {
    readContent,
    createUpdateContent
}