const nodeExternals = require('webpack-node-externals');
const { resolve } = require('path');

module.exports = function (options) {
  return {
    ...options,
    resolve: {
      ...options.resolve,
      alias: {
        '@flareo/shared': resolve(__dirname, '../packages/shared/src/index.js'),
      },
    },
    externals: [
      nodeExternals({
        allowlist: ['@flareo/shared'],
      }),
    ],
  };
};
