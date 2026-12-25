import { createRouter, createWebHistory } from 'vue-router'

import { isCollageEnabled, isDocumentPhotoEnabled, isSocialAvatarEnabled } from '../config/features'
import HomeView from '../views/HomeView.vue'

const router = createRouter({
  history: createWebHistory(import.meta.env.BASE_URL),
  routes: [
    {
      path: '/',
      name: 'home',
      component: HomeView,
    },
    {
      path: '/about',
      name: 'about',
      // route level code-splitting
      // this generates a separate chunk (About.[hash].js) for this route
      // which is lazy-loaded when the route is visited.
      component: () => import('../views/AboutView.vue'),
    },
    {
      path: '/download',
      name: 'download',
      component: () => import('../views/DownloadView.vue'),
    },
    {
      path: '/pricing',
      name: 'pricing',
      component: () => import('../views/PricingView.vue'),
    },
    {
      path: '/tools',
      name: 'tools',
      component: () => import('../views/ToolsView.vue'),
    },
    {
      path: '/history',
      name: 'history',
      component: () => import('../views/HistoryView.vue'),
    },
    {
      path: '/docs',
      name: 'docs',
      component: () => import('../views/DocsView.vue'),
    },
    {
      path: '/privacy',
      name: 'privacy',
      component: () => import('../views/PrivacyView.vue'),
    },
    {
      path: '/terms',
      name: 'terms',
      component: () => import('../views/TermsView.vue'),
    },
    {
      path: '/login',
      name: 'login',
      component: () => import('../views/LoginView.vue'),
    },
    {
      path: '/register',
      name: 'register',
      component: () => import('../views/RegisterView.vue'),
    },
    {
      path: '/profile',
      name: 'profile',
      component: () => import('../views/ProfileView.vue'),
    },
    {
      path: '/forgot-password',
      name: 'forgot-password',
      component: () => import('../views/ForgotPasswordView.vue'),
    },
    {
      path: '/auth/client',
      name: 'client-auth',
      component: () => import('../views/ClientAuthView.vue'),
    },
    // In-site tool (source: sub/batch-image-collage). Lazy-loaded so the marketing
    // pages never pay for the collage bundle. Registered conditionally so
    // VITE_COLLAGE_ENABLED=false is a real rollback switch (B-16).
    ...(isCollageEnabled()
      ? [
          {
            path: '/tools/batch-image-collage',
            name: 'batch-image-collage',
            component: () => import('../../sub/batch-image-collage/views/ImageCollageView.vue'),
          },
        ]
      : []),
    ...(isDocumentPhotoEnabled()
      ? [
          {
            path: '/tools/document-photo-resizer',
            name: 'document-photo-resizer',
            component: () => import('../../sub/document-photo-resizer/views/DocumentPhotoView.vue'),
          },
        ]
      : []),
    ...(isSocialAvatarEnabled()
      ? [
          {
            path: '/tools/social-avatar-maker',
            name: 'social-avatar-maker',
            component: () => import('../../sub/social-avatar-maker/views/SocialAvatarView.vue'),
          },
        ]
      : []),
    {
      // Catch all route for 404 pages
      path: '/:pathMatch(.*)*',
      name: 'NotFound',
      component: () => import('../views/NotFound.vue'),
    },
  ],
})

export default router
