import { createRouter, createWebHistory } from "vue-router";

import Docs from "../pages/Docs.vue";
import Home from "../pages/Home.vue";

const routes = [
  { path: "/", component: Home },
  { path: "/docs", component: Docs },
];

export const router = createRouter({
  history: createWebHistory(),
  routes,
});
