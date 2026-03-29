const fs = require('fs');
function replaceStr(path, searchStr, replacementStr) {
  if (fs.existsSync(path)) {
    let content = fs.readFileSync(path, 'utf8');
    if (content.includes(searchStr)) {
      content = content.replace(searchStr, replacementStr);
      fs.writeFileSync(path, content, 'utf8');
      console.log(`Replaced in ${path}`);
    }
  }
}

// NextJS CSP
replaceStr(
  'frontend/next.config.js',
  `const nextConfig = {`,
  `const nextConfig = {\n  async headers() {\n    return [\n      {\n        source: '/(.*)',\n        headers: [\n          { key: 'Content-Security-Policy', value: "default-src 'self'; script-src 'self' 'unsafe-inline' 'unsafe-eval'; style-src 'self' 'unsafe-inline';" }\n        ],\n      },\n    ];\n  },`
);

replaceStr(
  'backend/src/modules/cloud-accounts/cloud-accounts.controller.ts',
  `@Query('state') state: string,`,
  `@Query('state') state: string,`
);

replaceStr(
  'backend/src/modules/cloud-accounts/cloud-accounts.controller.ts',
  `async oauthCallback(`,
  `async oauthCallback(`
);
replaceStr(
  'backend/src/modules/cloud-accounts/cloud-accounts.controller.ts',
  `async oauthCallback(\n    @Param('provider') provider: string,\n    @Query('code') code: string,\n    @Query('state') state: string,\n    @Res() res: Response,\n  ) {\n    const frontendUrl = process.env['FRONTEND_URL'] ?? 'https://app.flareo.in';\n    try {\n      await this.cloudAccountsService.createFromOAuth(provider.toUpperCase(), code, state);`,
  `async oauthCallback(\n    @Param('provider') provider: string,\n    @Query('code') code: string,\n    @Query('state') state: string,\n    @Res() res: Response,\n  ) {\n    const frontendUrl = process.env['FRONTEND_URL'] ?? 'https://app.flareo.in';\n    if (!state || !code) return res.redirect(\`\${frontendUrl}/cloud-accounts?error=missing_params\`);\n    try {\n      await this.cloudAccountsService.createFromOAuth(provider.toUpperCase(), code, state);`
);

// H-04 Analytics date max limit
replaceStr(
  'backend/src/modules/analytics/analytics.controller.ts',
  `import { Controller`,
  `import { Controller`
); // Check if exists

