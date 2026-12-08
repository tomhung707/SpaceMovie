import { Config } from '@remotion/cli/config';

Config.overrideWebpackConfig((currentConfiguration) => {
  return {
    ...currentConfiguration,
    resolve: {
      ...currentConfiguration.resolve,
      extensionAlias: {
        '.ts': ['.ts', '.tsx', '.js'],
        '.tsx': ['.tsx', '.ts', '.js'],
        '.js': ['.ts', '.tsx', '.js'],
      },
    },
  };
});
