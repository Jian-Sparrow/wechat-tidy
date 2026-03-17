// PM2 生态系统配置文件
// 文档: https://pm2.keymetrics.io/docs/usage/application-declaration/

module.exports = {
  apps: [
    {
      name: 'wechat-tidy',
      script: 'src/index.js',
      cwd: '/var/www/wechat-tidy/server',

      // 实例数量 (max = CPU 核心数)
      instances: 1,

      // 执行模式
      exec_mode: 'fork',

      // 自动重启
      autorestart: true,
      watch: false,
      max_memory_restart: '500M',

      // 重启策略
      restart_delay: 3000,
      max_restarts: 10,

      // 环境变量
      env_production: {
        NODE_ENV: 'production',
        PORT: 3000
      },

      // 日志配置
      log_date_format: 'YYYY-MM-DD HH:mm:ss',
      error_file: '/var/www/wechat-tidy/logs/error.log',
      out_file: '/var/www/wechat-tidy/logs/out.log',
      merge_logs: true,

      // 进程管理
      kill_timeout: 5000,
      listen_timeout: 3000,
      wait_ready: false
    }
  ],

  // 部署配置 (可选)
  deploy: {
    production: {
      user: 'root',
      host: 'your-server-ip',
      ref: 'origin/main',
      repo: 'git@github.com:your-username/wechat-tidy.git',
      path: '/var/www/wechat-tidy',
      'post-deploy': 'cd server && npm install && pm2 reload ecosystem.config.js --env production',
      'pre-setup': 'apt-get install git -y'
    }
  }
}