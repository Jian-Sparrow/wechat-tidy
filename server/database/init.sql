-- 数据库初始化脚本
-- 创建数据库
CREATE DATABASE IF NOT EXISTS wechat_tidy DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

USE wechat_tidy;

-- 用户表
CREATE TABLE IF NOT EXISTS users (
  id VARCHAR(32) PRIMARY KEY,
  openid VARCHAR(64) UNIQUE NOT NULL,
  nickname VARCHAR(64),
  avatar_url VARCHAR(256),
  summary_time TIME DEFAULT '21:00:00' COMMENT '总结时间',
  push_enabled TINYINT DEFAULT 1 COMMENT '是否开启推送',
  push_type ENUM('daily', 'single', 'both') DEFAULT 'daily' COMMENT '推送类型',
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX idx_openid (openid),
  INDEX idx_summary_time (summary_time)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='用户表';

-- 文章表
CREATE TABLE IF NOT EXISTS articles (
  id VARCHAR(32) PRIMARY KEY,
  user_id VARCHAR(32) NOT NULL,
  title VARCHAR(512) NOT NULL,
  source VARCHAR(128) COMMENT '来源公众号',
  original_url VARCHAR(1024) COMMENT '原文链接',
  content TEXT COMMENT '文章内容',
  status ENUM('pending', 'summarized') DEFAULT 'pending' COMMENT '状态',
  added_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP COMMENT '添加时间',
  summarized_at TIMESTAMP NULL COMMENT '总结时间',
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  INDEX idx_user_id (user_id),
  INDEX idx_status (status),
  INDEX idx_added_at (added_at),
  UNIQUE KEY uk_user_url (user_id, original_url(255))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='文章表';

-- 摘要表
CREATE TABLE IF NOT EXISTS summaries (
  id VARCHAR(32) PRIMARY KEY,
  article_id VARCHAR(32) NOT NULL,
  user_id VARCHAR(32) NOT NULL,
  content_summary TEXT COMMENT '内容摘要',
  key_points JSON COMMENT '核心观点',
  highlights JSON COMMENT '关键要点',
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (article_id) REFERENCES articles(id) ON DELETE CASCADE,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  UNIQUE KEY uk_article (article_id),
  INDEX idx_user_id (user_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='摘要表';

-- 每日汇总表
CREATE TABLE IF NOT EXISTS daily_summaries (
  id VARCHAR(32) PRIMARY KEY,
  user_id VARCHAR(32) NOT NULL,
  summary_date DATE NOT NULL COMMENT '汇总日期',
  overview TEXT COMMENT '今日概览',
  topics JSON COMMENT '主题标签',
  articles_summary JSON COMMENT '文章摘要列表',
  insights TEXT COMMENT '今日启发',
  article_count INT DEFAULT 0 COMMENT '文章数量',
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  UNIQUE KEY uk_user_date (user_id, summary_date),
  INDEX idx_user_id (user_id),
  INDEX idx_summary_date (summary_date)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='每日汇总表';

-- 订阅消息记录表
CREATE TABLE IF NOT EXISTS subscriptions (
  id VARCHAR(32) PRIMARY KEY,
  user_id VARCHAR(32) NOT NULL,
  template_id VARCHAR(64) NOT NULL COMMENT '模板ID',
  subscribed TINYINT DEFAULT 1 COMMENT '是否订阅',
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  UNIQUE KEY uk_user_template (user_id, template_id),
  INDEX idx_user_id (user_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='订阅消息记录表';