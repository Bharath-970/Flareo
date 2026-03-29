const fs = require('fs');

function replaceStr(path, searchStr, replacementStr) {
  if (fs.existsSync(path)) {
    let content = fs.readFileSync(path, 'utf8');
    if (content.includes(searchStr)) {
        content = content.replace(searchStr, replacementStr);
        fs.writeFileSync(path, content, 'utf8');
        console.log(`Replaced in ${path}`);
    } else {
        console.log(`String not found in ${path}`);
    }
  } else {
    console.log(`File not found: ${path}`);
  }
}

// 1. common/utils/encryption.util.ts
replaceStr(
  'backend/src/common/utils/encryption.util.ts',
  `if (!key || key.length !== 32) {\n    throw new Error('ENCRYPTION_KEY must be exactly 32 characters');\n  }\n  return Buffer.from(key, 'utf8');`,
  `if (!key || key.length !== 64 || !/^[0-9a-fA-F]+$/.test(key)) {\n    throw new Error('ENCRYPTION_KEY must be exactly 64 character hex string');\n  }\n  return Buffer.from(key, 'hex');`
);

// 2. auth/strategies/jwt.strategy.ts
replaceStr(
  'backend/src/modules/auth/strategies/jwt.strategy.ts',
  `    const user = await this.prisma.user.findUnique({\n      where: { id: payload.sub },`,
  `    const member = await this.prisma.organizationMember.findUnique({\n      where: {\n        organizationId_userId: {\n          organizationId: payload.organizationId,\n          userId: payload.sub,\n        },\n      },\n    });\n\n    if (!member) {\n      throw new UnauthorizedException('User is not a member of this organization');\n    }\n\n    const user = await this.prisma.user.findUnique({\n      where: { id: payload.sub },`
);

// 3. deleteAccount passwordHash + strip Razorpay IDs
replaceStr(
  'backend/src/modules/users/users.service.ts',
  `          firstName: 'Deleted',\n          lastName: 'User',\n          passwordHash: tombstoneHash,`,
  `          firstName: 'Deleted',\n          lastName: 'User',\n          passwordHash: tombstoneHash,\n          razorpayCustomerId: null,\n          razorpaySubscriptionId: null,`
);

replaceStr(
  'backend/src/modules/users/users.service.ts',
  `    const tombstoneHash = await bcrypt.hash(crypto.randomBytes(32).toString('hex'), 12);`,
  `    const user = await this.prisma.user.findUnique({ where: { id: userId } });\n    if (!user) throw new NotFoundException('User not found');\n\n    const tombstoneHash = await bcrypt.hash(crypto.randomBytes(32).toString('hex'), 12);`
);

// 4. frontend/src/middleware.ts null check
replaceStr(
  'frontend/src/middleware.ts',
  `function isTokenExpired(token: string): boolean {\n  try {\n    const payload = JSON.parse(atob(token.split('.')[1]!))`,
  `function isTokenExpired(token: string): boolean {\n  if (!token || token === 'null' || !token.includes('.')) return true;\n  try {\n    const payload = JSON.parse(atob(token.split('.')[1]!))`
);

// 5. sanitize HTML regex fix
replaceStr(
  'backend/src/common/pipes/sanitization.pipe.ts',
  `// Note: NO /g flag — stateful RegExp with /g maintains lastIndex across calls,`,
  `// Note: NO /g flag — stateful RegExp with /g maintains lastIndex across calls,`
);

