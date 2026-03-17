const path = require('path');
const nodeExternals = require('webpack-node-externals');

module.exports = function (options) {
  return {
    ...options,
    entry: './src/main.ts',
    externals: [
      nodeExternals({
        modulesDir: path.resolve(__dirname, '../node_modules'),
      }),
    ],
    resolve: {
      ...options.resolve,
      alias: {
        '@flexcost/shared': path.resolve(__dirname, '../packages/shared/src/index.ts'),
      },
    },
  };
};
