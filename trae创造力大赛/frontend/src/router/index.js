import { createRouter, createWebHashHistory } from 'vue-router';
import Home from '../views/Home.vue';
import JobDetail from '../views/JobDetail.vue';
import Report from '../views/Report.vue';
import Inspect from '../views/Inspect.vue';
import Publish from '../views/Publish.vue';
import Me from '../views/Me.vue';
import Knowledge from '../views/Knowledge.vue';
import Auth from '../views/Auth.vue';
import Messages from '../views/Messages.vue';
import Chat from '../views/Chat.vue';

// hash 路由（AGENTS.md §5）：#/、#/job/:id、#/report/:id、#/inspect、#/publish、#/messages、#/chat/:id、#/me、#/knowledge、#/login、#/register
const routes = [
  { path: '/', name: 'home', component: Home, meta: { tab: 'jobs' } },
  { path: '/job/:id', name: 'job-detail', component: JobDetail, meta: { subPage: true } },
  { path: '/report/:id', name: 'report', component: Report, meta: { subPage: true } },
  { path: '/messages', name: 'messages', component: Messages, meta: { subPage: true } },
  { path: '/chat/:id', name: 'chat', component: Chat, meta: { subPage: true } },
  { path: '/login', name: 'login', component: Auth, meta: { subPage: true, mode: 'login' } },
  { path: '/register', name: 'register', component: Auth, meta: { subPage: true, mode: 'register' } },
  { path: '/report/:id', name: 'report', component: Report, meta: { subPage: true } },
  { path: '/inspect', name: 'inspect', component: Inspect, meta: { tab: 'inspect' } },
  { path: '/publish', name: 'publish', component: Publish, meta: { tab: 'publish' } },
  { path: '/me', name: 'me', component: Me, meta: { tab: 'me' } },
  { path: '/knowledge', name: 'knowledge', component: Knowledge, meta: { tab: 'knowledge' } },
  { path: '/:pathMatch(.*)*', redirect: '/' }
];

const router = createRouter({
  history: createWebHashHistory(),
  routes,
  scrollBehavior(to, from, savedPosition) {
    return savedPosition || { top: 0 };
  }
});

export default router;
