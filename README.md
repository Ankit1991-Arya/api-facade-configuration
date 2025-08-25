# api-facade-configuration
Configuration-as-code repository for API Facade
## Creating a new configuration for claim-based-routing
1. Create a new branch from the `master` branch. Make sure you branch from the current version of `master`.
2. Create a new JSON file in the `routing` folder under the folder for the target environment. Name the file the same as the `configName` property in your configuration. For example, if you were creating a configuration with the `configName` "test" in the sandbox environment, you would write your configuration data to `routing/sandbox/test.json`.
3. Commit the new config file, push your branch.
4. Open a new pull request to merge your branch into the `master` branch.
5. Make sure the `validate` Github action passes for your pull request. If it does not, correct any issues before proceeding.
6. Have somebody else from the Platform API team review, approve, and merge your PR. Check the output of the `update` action to ensure no failures occurred.
## Onboarding new service/ Update existing service configuration
https://nice-ce-cxone-prod.atlassian.net/wiki/spaces/IN/pages/750026794/API+Facade+-+Enhance+API+onboarding+experience
