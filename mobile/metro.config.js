// Metro config: the app reuses the web app's platform-neutral core in ../src
// (DSL parser, model, layout, renderer, animation timeline, i18n, legal texts).
const path = require('path');
const { getDefaultConfig } = require('expo/metro-config');

const projectRoot = __dirname;
const sharedRoot = path.resolve(projectRoot, '../src');

const config = getDefaultConfig(projectRoot);

config.watchFolders = [sharedRoot];
// Resolve every package (pako, elkjs, lucide…) from the app's own node_modules,
// even when the importing file lives in ../src.
config.resolver.nodeModulesPaths = [path.resolve(projectRoot, 'node_modules')];
config.resolver.disableHierarchicalLookup = true;

module.exports = config;
