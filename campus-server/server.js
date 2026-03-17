const express = require('express');
const sqlite3 = require('sqlite3').verbose();
const cors = require('cors');
const multer = require('multer');
const path = require('path');
const fs = require('fs');

const app = express();
app.use(express.json());
app.use(cors());
// 开放 uploads 文件夹，让小程序能通过 URL 访问图片
app.use('/uploads', express.static(path.join(__dirname, 'uploads')));

// 1. 初始化 SQLite 数据库
const db = new sqlite3.Database('./campus_community.db', (err) => {
    if (err) console.error("数据库连接失败", err);
    else {
        console.log("✅ SQLite 数据库连接成功");
        initDB();
    }
});

// 建表逻辑
function initDB() {
    db.serialize(() => {
        // 用户表
        db.run(`CREATE TABLE IF NOT EXISTS users (
            openid TEXT PRIMARY KEY, nickname TEXT, avatar_url TEXT,
            student_id TEXT, class_name TEXT, is_verified INTEGER DEFAULT 0,
            points INTEGER DEFAULT 0, create_time DATETIME DEFAULT CURRENT_TIMESTAMP
        )`);
        // 帖子表
        db.run(`CREATE TABLE IF NOT EXISTS posts (
            id INTEGER PRIMARY KEY AUTOINCREMENT, author_openid TEXT,
            type INTEGER, content TEXT, media_urls TEXT, subject TEXT,
            likes INTEGER DEFAULT 0, status INTEGER DEFAULT 1,
            create_time DATETIME DEFAULT CURRENT_TIMESTAMP
        )`);
        // 互动与任务日志表 (防刷分)
        db.run(`CREATE TABLE IF NOT EXISTS task_logs (
            id INTEGER PRIMARY KEY AUTOINCREMENT, openid TEXT, action TEXT,
            target_id INTEGER, points_earned INTEGER, date_str TEXT,
            create_time DATETIME DEFAULT CURRENT_TIMESTAMP
        )`);
    });
}

// 2. 配置图片上传 (Multer)
const storage = multer.diskStorage({
    destination: (req, file, cb) => cb(null, 'uploads/'),
    filename: (req, file, cb) => cb(null, Date.now() + path.extname(file.originalname))
});
const upload = multer({ storage });

// --- API 接口 ---

// [模拟登录] 获取/注册用户 (真实环境需换成 wx.login 换取 openid)
app.post('/api/login', (req, res) => {
    const { openid, nickname, avatar_url } = req.body; // 测试阶段前端直接传一个固定的openid
    db.get(`SELECT * FROM users WHERE openid = ?`, [openid], (err, row) => {
        if (!row) {
            db.run(`INSERT INTO users (openid, nickname, avatar_url) VALUES (?, ?, ?)`, [openid, nickname, avatar_url]);
        }
        res.json({ success: true, openid });
    });
});

// [班级认证]
app.post('/api/verify', (req, res) => {
    const { openid, student_id, class_name } = req.body;
    db.run(`UPDATE users SET student_id = ?, class_name = ?, is_verified = 1 WHERE openid = ?`, 
        [student_id, class_name, openid], (err) => {
        if (err) return res.status(500).json({ success: false, msg: err.message });
        res.json({ success: true, msg: '认证成功' });
    });
});

// [上传图片]
app.post('/api/upload', upload.single('file'), (req, res) => {
    if (!req.file) return res.status(400).json({ success: false, msg: '无文件' });
    const fileUrl = `http://127.0.0.1:3000/uploads/${req.file.filename}`;
    res.json({ success: true, url: fileUrl });
});

// [发布内容 & 发帖加积分]
app.post('/api/posts', (req, res) => {
    const { openid, type, content, media_urls, subject } = req.body;
    const mediaJson = JSON.stringify(media_urls || []);
    const dateStr = new Date().toISOString().split('T')[0];

    db.run(`INSERT INTO posts (author_openid, type, content, media_urls, subject) VALUES (?, ?, ?, ?, ?)`,
        [openid, type, content, mediaJson, subject], function(err) {
            if (err) return res.json({ success: false });
            
            const postId = this.lastID;
            // 防刷分检查：每天发帖最多加2次积分，每次5分
            db.get(`SELECT COUNT(*) as count FROM task_logs WHERE openid = ? AND action = 'post' AND date_str = ?`, 
                [openid, dateStr], (err, row) => {
                if (row.count < 2) {
                    db.run(`INSERT INTO task_logs (openid, action, target_id, points_earned, date_str) VALUES (?, 'post', ?, 5, ?)`, [openid, postId, dateStr]);
                    db.run(`UPDATE users SET points = points + 5 WHERE openid = ?`, [openid]);
                }
            });
            res.json({ success: true, msg: '发布成功' });
    });
});

// [获取动态列表]
app.get('/api/posts', (req, res) => {
    const { type } = req.query;
    db.all(`SELECT p.*, u.nickname, u.avatar_url FROM posts p 
            LEFT JOIN users u ON p.author_openid = u.openid 
            WHERE p.type = ? AND p.status = 1 ORDER BY p.id DESC LIMIT 20`, [type], (err, rows) => {
        rows.forEach(r => r.media_urls = JSON.parse(r.media_urls));
        res.json({ success: true, data: rows });
    });
});

// [点赞 & 防重复点赞防刷分]
app.post('/api/like', (req, res) => {
    const { openid, post_id } = req.body;
    const dateStr = new Date().toISOString().split('T')[0];

    // 检查是否已经点过赞
    db.get(`SELECT * FROM task_logs WHERE openid = ? AND action = 'like' AND target_id = ?`, [openid, post_id], (err, row) => {
        if (row) return res.json({ success: false, msg: '你已经点过赞啦' });

        // 更新点赞数并记录
        db.run(`UPDATE posts SET likes = likes + 1 WHERE id = ?`, [post_id]);
        db.run(`INSERT INTO task_logs (openid, action, target_id, points_earned, date_str) VALUES (?, 'like', ?, 1, ?)`, [openid, post_id, dateStr]);
        
        // 每天点赞最多加5次积分(5分)
        db.get(`SELECT COUNT(*) as count FROM task_logs WHERE openid = ? AND action = 'like' AND date_str = ?`, [openid, dateStr], (err, log) => {
            if (log.count <= 5) db.run(`UPDATE users SET points = points + 1 WHERE openid = ?`, [openid]);
        });

        res.json({ success: true, msg: '点赞成功' });
    });
});

// 获取用户信息
app.get('/api/user', (req, res) => {
    db.get(`SELECT * FROM users WHERE openid = ?`, [req.query.openid], (err, row) => {
        res.json({ success: true, data: row });
    });
});

const PORT = 3000;
app.listen(PORT, '0.0.0.0', () => {
    console.log(`✅ 本地服务器运行中: http://127.0.0.1:${PORT}`);
});