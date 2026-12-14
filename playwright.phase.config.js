import {defineConfig} from '@playwright/test';
const live=process.env.PHASE_TEST_BASE_URL;
export default defineConfig({
 testDir:'./tests',testMatch:'phase-total.spec.js',workers:1,timeout:30000,
 use:{baseURL:live||'http://127.0.0.1:5175',browserName:'chromium',headless:true},
 webServer:live?undefined:{command:'VITE_API_URL=https://planner-fixture.invalid npm run dev -- --port 5175',url:'http://127.0.0.1:5175',reuseExistingServer:false}
});
