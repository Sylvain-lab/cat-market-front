module.exports = {
    apps: [
        {
            name: 'cat-market-server',
            cwd: __dirname,
            script: 'server.js',
            exec_mode: 'cluster',
            instances: process.env.PM2_INSTANCES || '2',
            env: {
                NODE_ENV: 'production'
            }
        }
    ]
};
