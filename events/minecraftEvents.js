'use strict';

const botManager = require('../minecraft/BotManager');
const behaviors = require('../minecraft/behaviors');
const antiAfkManager = require('../minecraft/AntiAfkManager');
const actions = require('../minecraft/actions');
const notifications = require('../handlers/notificationHandler');
const statsHandler = require('../handlers/statsHandler');
const config = require('../config');
const { playersDB, activationsDB } = require('../database');
const logger = require('../utils/logger');
const securityService = require('../services/securityService');

const DEATH_PATTERNS = [
  / was slain by /i,
  / was shot by /i,
  / was killed by /i,
  / died/i,
  / drowned/i,
  / blew up/i,
  / fell /i,
  / burned to death/i,
  / was burnt/i,
  / withered away/i,
  / starved to death/i,
  / suffocated/i,
];

let lastKnownServerUp = null;
let discordClientForActivation = null;

/**
 * إذا كان نظام التفعيل مفعّلاً وخيار "اطرد غير المفعّلين" مفعّل في الإعدادات،
 * يتحقق من وجود اللاعب ضمن قائمة المفعّلين (activationsDB) ويطرده إن لم يكن كذلك.
 * لا يلمس أي أوامر Discord؛ يستخدم نفس actions.kickPlayer المستخدمة في أمر /اطرد.
 */
async function maybeKickUnactivatedPlayer(username) {
  if (!config.activation?.enabled || !config.activation?.kickUnactivated) return;
  try {
    const record = await activationsDB.get(`mc:${username.toLowerCase()}`);
    let approved = record?.status === 'approved';
    if (approved && config.activation.activatedRoleId && discordClientForActivation) {
      try {
        const member = await discordClientForActivation.guilds.cache.get(config.discord.guildId)?.members.fetch(record.discordUserId);
        approved = !!member?.roles.cache.has(config.activation.activatedRoleId);
      } catch { /* إذا تعذر جلب العضو، نستخدم حالة الربط المحفوظة */ }
    }
    if (approved) return;
    const delayMs = (config.activation?.kickDelaySeconds ?? 5) * 1000;
    setTimeout(() => {
      try {
        actions.kickPlayer(botManager, username, '❌ أنت غير مفعّل في Discord. فعّل حسابك أولاً.');
        logger.info('minecraft', `تم طرد اللاعب ${username} تلقائيًا لعدم التفعيل`);
      } catch (err) {
        logger.error('error', `فشل طرد اللاعب غير المفعّل (${username}): ${err.message}`);
      }
    }, delayMs);
  } catch (err) {
    logger.error('error', `خطأ أثناء التحقق من تفعيل اللاعب ${username}: ${err.message}`);
  }
}

function registerMinecraftEvents(discordClient) {
  discordClientForActivation = discordClient;
  botManager.attachBehaviors(behaviors);
  botManager.attachAntiAfk(antiAfkManager);

  botManager.on('spawn', async () => {
    logger.info('minecraft', 'حدث Spawn: البوت جاهز داخل العالم');
    await notifications.botConnected(discordClient);
    await statsHandler.updateStatsMessage(discordClient);

    if (lastKnownServerUp === false) {
      await notifications.serverRestarted(discordClient);
    }
    lastKnownServerUp = true;
  });

  botManager.on('disconnected', async (reason) => {
    await notifications.botDisconnected(discordClient, reason);
    await statsHandler.updateStatsMessage(discordClient);
  });

  botManager.on('kicked', async (reason) => {
    await notifications.botDisconnected(discordClient, JSON.stringify(reason));
    await statsHandler.updateStatsMessage(discordClient);
  });

  botManager.on('reconnecting', async (attempt) => {
    await notifications.botReconnecting(discordClient, attempt);
  });

  botManager.on('error', async () => {
    await statsHandler.updateStatsMessage(discordClient);
  });

  botManager.on('playerJoined', async (player) => {
    if (config.security.emergencyLock) {
      try { actions.kickPlayer(botManager, player.username, '🚨 السيرفر في وضع الطوارئ، الدخول متوقف مؤقتًا.'); } catch {}
      return;
    }
    await playersDB.update(player.username, (current) => ({
      ...(current || {}),
      username: player.username,
      lastJoin: new Date().toISOString(),
      status: 'online',
    }));
    await notifications.playerJoined(discordClient, player.username);
    await statsHandler.updateStatsMessage(discordClient);

    await maybeKickUnactivatedPlayer(player.username);
  });

  securityService.on('violation', async ({ username, type, points, score, details }) => {
    if (score < config.security.autoBanThreshold || !config.security.autoBan) return;
    try {
      if (securityService.canAlert(`ban:${username}`, 60000)) {
        actions.banPlayer(botManager, username, `${type} | violations=${score}`);
        await securityService.recordLog('bans', { username, reason: type, score, details, duration: 'permanent' });
        await notifications.playerBanned(discordClient, username, `${type} | violations=${score}`);
      }
    } catch (err) {
      logger.error('error', `فشل الباند التلقائي للاعب ${username}: ${err.message}`);
    }
  });

  botManager.on('playerLeft', async (player) => {
    await playersDB.update(player.username, (current) => ({
      ...(current || {}),
      username: player.username,
      lastLeave: new Date().toISOString(),
      status: 'offline',
    }));
    await notifications.playerLeft(discordClient, player.username);
    await statsHandler.updateStatsMessage(discordClient);
  });

  botManager.on('playerChat', async ({ username, message }) => {
    const match=String(message||'').trim().match(/^\/verify\s+([A-Za-z0-9]+)$/i);
    if(!match) return;
    const record=await securityService.verifyCode(username,match[1]);
    if(!record) { try { botManager.bot.chat(`/tell ${username} ❌ رمز الربط غير صحيح أو لا يطابق الحساب.`); } catch {} return; }
    try {
      const guild=discordClient.guilds.cache.get(config.discord.guildId);
      const member=await guild?.members.fetch(record.discordUserId);
      const hasRole=!!member?.roles.cache.has(config.activation.activatedRoleId);
      if(hasRole) { await securityService.approve(record.discordUserId,username,'self-verification'); }
      botManager.bot.chat(`/tell ${username} ${hasRole?'✅ تم ربط حسابك وتفعيلك.':'✅ تم ربط حسابك. بانتظار تفعيل رتبة Discord.'}`);
    } catch(err) { logger.error('error',`فشل إكمال ربط ${username}: ${err.message}`); }
  });

  botManager.on('serverMessage', async (text) => {
    if (DEATH_PATTERNS.some((pattern) => pattern.test(text))) {
      const username = text.split(' ')[0];
      if (username) {
        await notifications.playerDeath(discordClient, username, null);
      }
    }
  });
}

module.exports = { registerMinecraftEvents };
