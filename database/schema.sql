-- Properties table schema for idealista crawler
CREATE TABLE IF NOT EXISTS properties (
  id VARCHAR(36) PRIMARY KEY,              -- UUID
  title VARCHAR(255) NOT NULL,             -- 标题
  price INT NOT NULL,                      -- 月租价格 (EUR)
  area INT NOT NULL,                       -- 面积 (m²)
  rooms INT NOT NULL,                      -- 房间数
  location VARCHAR(255),                   -- 位置
  description TEXT,                        -- 描述
  phone VARCHAR(50),                       -- 电话
  screenshots TEXT,                        -- 截图URL列表 (逗号分隔)
  crawled_at DATETIME NOT NULL,            -- 抓取时间
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP  -- 记录创建时间
);

-- Indexes for common queries
CREATE INDEX IF NOT EXISTS idx_properties_crawled_at ON properties(crawled_at);
CREATE INDEX IF NOT EXISTS idx_properties_price ON properties(price);
CREATE INDEX IF NOT EXISTS idx_properties_location ON properties(location);