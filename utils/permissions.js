'use strict';

const config = require('../config');

function isOwner(interaction) {
  const ownerId = config.discord.ownerId;
  return !!ownerId && interaction?.user?.id === ownerId;
}

function isAdmin(interaction) {
  // الأمن الحقيقي للوحة والأوامر الحساسة يعتمد على Owner ID فقط.
  // يبقى adminRoleId متاحًا فقط للميزات التي تحتاج مشرفين إذا تم توسيعها لاحقًا.
  return isOwner(interaction);
}

module.exports = { isOwner, isAdmin };
