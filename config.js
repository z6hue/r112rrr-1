'use strict';

require('dotenv').config();

/**
 * الإعدادات المركزية للمشروع
 * يتم تحميل كل القيم من ملف .env مع قيم افتراضية آمنة
 */
const config = {
  minecraft: {
    host: process.env.MC_HOST || 'localhost',
    port: parseInt(process.env.MC_PORT || '25565', 10),
    username: process.env.MC_USERNAME || 'IraqBabylonBot',
    password: process.env.MC_PASSWORD || '',
    version: process.env.MC_VERSION || false,
    auth: process.env.MC_AUTH || 'offline',
    autoRegister: (process.env.MC_AUTO_REGISTER || 'true') === 'true',
    autoLogin: (process.env.MC_AUTO_LOGIN || 'true') === 'true',
    registerCommand: process.env.MC_REGISTER_COMMAND || '/register {password} {password}',
    loginCommand: process.env.MC_LOGIN_COMMAND || '/login {password}',
  },

  discord: {
    token: process.env.DISCORD_TOKEN,
    clientId: process.env.DISCORD_CLIENT_ID,
    guildId: process.env.DISCORD_GUILD_ID,
    ownerId: process.env.DISCORD_OWNER_ID || process.env.DISCORD_USER_ID || null,
    statsChannelId: process.env.DISCORD_STATS_CHANNEL_ID,
    notificationsChannelId: process.env.DISCORD_NOTIFICATIONS_CHANNEL_ID,
    logsChannelId: process.env.DISCORD_LOGS_CHANNEL_ID,
    adminRoleId: process.env.DISCORD_ADMIN_ROLE_ID || null,
  },

  bot: {
    reconnectDelaySeconds: parseInt(process.env.RECONNECT_DELAY || '10', 10),
    statsUpdateIntervalMinutes: parseInt(process.env.STATS_UPDATE_INTERVAL_MINUTES || '5', 10),
    logLevel: process.env.LOG_LEVEL || 'info',

    // ---------- نظام Anti-AFK ----------
    antiAfk: {
      enabled: (process.env.ANTI_AFK_ENABLED || 'true') === 'true',
      radius: parseInt(process.env.ANTI_AFK_RADIUS || '12', 10),
      minIntervalSeconds: parseInt(process.env.ANTI_AFK_MIN_INTERVAL_SECONDS || '20', 10),
      maxIntervalSeconds: parseInt(process.env.ANTI_AFK_MAX_INTERVAL_SECONDS || '60', 10),
      afkKickWindowMinutes: parseInt(process.env.ANTI_AFK_KICK_WINDOW_MINUTES || '30', 10),
      afkKickThreshold: parseInt(process.env.ANTI_AFK_KICK_THRESHOLD || '2', 10),
    },
  },

  // ---------- نظام التفعيل ----------
  activation: {
    enabled: (process.env.ACTIVATION_ENABLED || 'false') === 'true',
    requestChannelId: process.env.ACTIVATION_REQUEST_CHANNEL_ID || null,
    activatedRoleId: process.env.ACTIVATED_ROLE_ID || null,
    kickUnactivated: (process.env.KICK_UNACTIVATED || 'false') === 'true',
    kickDelaySeconds: parseInt(process.env.ACTIVATION_KICK_DELAY_SECONDS || '5', 10),
  },



  // ---------- نظام الأمان المتكامل ----------
  security: {
    enabled: (process.env.SECURITY_ENABLED || 'true') === 'true',
    antiCheat: (process.env.ANTI_CHEAT_ENABLED || 'true') === 'true',
    antiXray: (process.env.ANTI_XRAY_ENABLED || 'true') === 'true',
    antiGrief: (process.env.ANTI_GRIEF_ENABLED || 'true') === 'true',
    antiSpam: (process.env.ANTI_SPAM_ENABLED || 'true') === 'true',
    antiFlood: (process.env.ANTI_FLOOD_ENABLED || 'true') === 'true',
    antiBot: (process.env.ANTI_BOT_ENABLED || 'false') === 'true',
    raidProtection: (process.env.RAID_PROTECTION_ENABLED || 'false') === 'true',
    inventoryProtection: (process.env.INVENTORY_PROTECTION_ENABLED || 'true') === 'true',
    adminAbuse: (process.env.ADMIN_ABUSE_ENABLED || 'true') === 'true',
    logs: (process.env.SECURITY_LOGS_ENABLED || 'true') === 'true',
    autoBan: (process.env.AUTO_BAN_ENABLED || 'true') === 'true',
    suspiciousThreshold: parseInt(process.env.SUSPICIOUS_THRESHOLD || '8', 10),
    autoBanThreshold: parseInt(process.env.AUTO_BAN_THRESHOLD || '12', 10),
    joinCheckIntervalMinutes: parseInt(process.env.JOIN_CHECK_INTERVAL_MINUTES || '2', 10),
    emergencyLock: false,
  },

  // ---------- نظام الإدارة ----------
  staff: {
    enabled: (process.env.STAFF_SYSTEM_ENABLED || 'true') === 'true',
    trialDays: parseInt(process.env.TRIAL_DAYS || '7', 10),
    roles: {
      owner: process.env.ROLE_OWNER_ID || null,
      governor: process.env.ROLE_GOVERNOR_ID || null,
      president: process.env.ROLE_PRESIDENT_ID || null,
      commander: process.env.ROLE_COMMANDER_ID || null,
      master: process.env.ROLE_MASTER_ID || null,
      trial: process.env.ROLE_TRIAL_SENTINEL_ID || null,
    },
  },

  channels: {
    security: process.env.SECURITY_CHANNEL_ID || null,
    antiCheat: process.env.ANTI_CHEAT_CHANNEL_ID || null,
    adminLogs: process.env.ADMIN_LOGS_CHANNEL_ID || null,
    applications: process.env.APPLICATIONS_CHANNEL_ID || null,
    activation: process.env.ACTIVATION_CHANNEL_ID || null,
    alerts: process.env.ALERTS_CHANNEL_ID || null,
  },

  timing: {
    backupMinutes: parseInt(process.env.BACKUP_INTERVAL_MINUTES || '360', 10),
    logsRetentionDays: parseInt(process.env.LOG_RETENTION_DAYS || '30', 10),
  },

  serverName: '🇮🇶 Iraq Babylon SMP',
};

module.exports = config;
