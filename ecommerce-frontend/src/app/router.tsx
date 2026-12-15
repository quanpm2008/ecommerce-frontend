import { createBrowserRouter, Outlet } from 'react-router'
import AdminLayout from '../layouts/AdminLayout'
import MainLayout from '../layouts/MainLayout'
import SellerLayout from '../layouts/SellerLayout'
import NotFoundPage from '../pages/NotFoundPage'
import { AdminAccountPage, AdminNotificationsPage } from '../pages/admin/AdminAccountPage'
import { AdminCategoriesPage } from '../pages/admin/AdminCategoriesPage'
import AdminDashboardPage from '../pages/admin/AdminDashboardPage'
import { AdminOrderDetailPage, AdminOrdersFinancePage } from '../pages/admin/AdminOrdersFinancePages'
import { AdminProductsPage } from '../pages/admin/AdminProductsPage'
import { AdminSellerApprovalPage } from '../pages/admin/AdminSellerApprovalPage'
import { AdminUserDetailPage, AdminUsersPage } from '../pages/admin/AdminUsersPages'
import {
  AdminLoginPage,
  CustomerLoginPage,
  CustomerRegisterPage,
  ForgotPasswordPage,
  ResetPasswordPage,
  SellerLoginPage,
  SellerRegisterPage,
} from '../pages/auth/AuthPages'
import { AddressesPage, ChangePasswordPage, ProfilePage } from '../pages/customer/AccountPages'
import { ProductDetailPage, SearchPage, SellerStorePage } from '../pages/customer/CatalogPages'
import HomePage from '../pages/customer/HomePage'
import {
  CustomerNotificationsPage,
  OrderSessionDetailPage,
  OrdersListPage,
} from '../pages/customer/OrderPages'
import { CartPage, CheckoutPage } from '../pages/customer/ShoppingPages'
import { AboutPage, ContactPage, PolicyPage } from '../pages/customer/StaticPages'
import SellerDashboardPage from '../pages/seller/SellerDashboardPage'
import { SellerRevenuePage, SellerWalletPage } from '../pages/seller/SellerFinancePages'
import { SellerOrderDetailPage, SellerOrdersPage } from '../pages/seller/SellerOrdersPages'
import { SellerProductsPage } from '../pages/seller/SellerProductsPage'
import {
  SellerNotificationsPage,
  SellerProfilePage,
  SellerReapplyPage,
} from '../pages/seller/SellerProfilePages'
import RequireRole from './RequireRole'

export const router = createBrowserRouter([
  // Customer app (Section II)
  {
    path: '/',
    Component: MainLayout,
    children: [
      { index: true, Component: HomePage }, // II.1
      { path: 'search', Component: SearchPage }, // II.2, II.3
      { path: 'products/:productId', Component: ProductDetailPage }, // II.4
      { path: 'sellers/:sellerId', Component: SellerStorePage }, // II.5
      { path: 'about', Component: AboutPage },
      { path: 'contact', Component: ContactPage },
      { path: 'policy', Component: PolicyPage },
      { path: 'chinh-sach', Component: PolicyPage },
      { path: 'chinh-sach/:docId', Component: PolicyPage },
      {
        element: (
          <RequireRole role="customer">
            <Outlet />
          </RequireRole>
        ),
        children: [
          { path: 'cart', Component: CartPage }, // II.6
          { path: 'checkout', Component: CheckoutPage }, // II.7, II.7b
          // payment-simulator return URL: http://localhost:5173/checkout/{checkoutSessionId}
          { path: 'checkout/:checkoutSessionId', Component: OrderSessionDetailPage }, // II.9b / II.9
          {
            path: 'account',
            children: [
              { index: true, Component: ProfilePage }, // II.10
              { path: 'addresses', Component: AddressesPage }, // II.10b
              { path: 'password', Component: ChangePasswordPage }, // II.10c
              { path: 'orders', Component: OrdersListPage }, // II.8
              { path: 'orders/:checkoutSessionId', Component: OrderSessionDetailPage }, // II.9, II.9b
              { path: 'notifications', Component: CustomerNotificationsPage }, // II.11
            ],
          },
        ],
      },
    ],
  },
  { path: '/login', Component: CustomerLoginPage },
  { path: '/register', Component: CustomerRegisterPage },
  { path: '/forgot-password', element: <ForgotPasswordPage role="customer" /> },
  // identity.password-reset.link-base points here: /reset-password?token=…
  { path: '/reset-password', element: <ResetPasswordPage role="customer" /> },

  // Seller app (Section III)
  {
    path: '/seller',
    element: (
      <RequireRole role="seller">
        <SellerLayout />
      </RequireRole>
    ),
    children: [
      { index: true, Component: SellerDashboardPage }, // III.1
      { path: 'orders', Component: SellerOrdersPage }, // III.2
      { path: 'orders/:orderId', Component: SellerOrderDetailPage }, // III.3
      { path: 'products', Component: SellerProductsPage }, // III.4, III.4a-c
      { path: 'revenue', Component: SellerRevenuePage }, // III.5
      { path: 'wallet', Component: SellerWalletPage }, // III.8, III.P3-P4
      { path: 'profile', Component: SellerProfilePage }, // III.6
      { path: 'notifications', Component: SellerNotificationsPage }, // III.7
    ],
  },
  { path: '/seller/login', Component: SellerLoginPage },
  { path: '/seller/register', Component: SellerRegisterPage },
  { path: '/seller/forgot-password', element: <ForgotPasswordPage role="seller" /> },
  { path: '/seller/reset-password', element: <ResetPasswordPage role="seller" /> },
  // identity.seller-reapplication.link-base points here: /seller/reapply?token=…
  { path: '/seller/reapply', Component: SellerReapplyPage },

  // Admin app (Section IV — no self sign-up)
  {
    path: '/admin',
    element: (
      <RequireRole role="admin">
        <AdminLayout />
      </RequireRole>
    ),
    children: [
      { index: true, Component: AdminDashboardPage }, // IV.1
      { path: 'users', Component: AdminUsersPage }, // IV.2
      { path: 'users/:kind/:id', Component: AdminUserDetailPage }, // IV.3
      { path: 'seller-approvals', Component: AdminSellerApprovalPage }, // IV.4
      { path: 'products', Component: AdminProductsPage }, // IV.5
      { path: 'categories', Component: AdminCategoriesPage }, // IV.6
      { path: 'orders', Component: AdminOrdersFinancePage }, // IV.8
      { path: 'orders/:orderId', Component: AdminOrderDetailPage }, // IV.9
      { path: 'notifications', Component: AdminNotificationsPage },
      { path: 'account', Component: AdminAccountPage }, // IV.10
    ],
  },
  { path: '/admin/login', Component: AdminLoginPage },
  { path: '/admin/forgot-password', element: <ForgotPasswordPage role="admin" /> },
  { path: '/admin/reset-password', element: <ResetPasswordPage role="admin" /> },

  { path: '*', Component: NotFoundPage },
])
