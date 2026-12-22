/** Shared frame for the customer screens (section II). */
export { default as CustomerShell, PageContainer } from './CustomerShell'
export {
  default as CustomerNavbar,
  type CustomerNavbarProps,
  type NavbarUser,
  type NavbarUserRole,
} from './CustomerNavbar'
export { default as CustomerFooter } from './CustomerFooter'
export {
  CustomerLinksProvider,
  defaultCustomerLinks,
  useCustomerLinks,
  type CustomerLinks,
  type SearchParams,
} from './links'
export {
  ProductSearchBox,
  ProductSuggestDropdown,
  useProductSuggestions,
  type ProductSearchBoxProps,
  type SearchSuggestionFetcher,
} from './ProductSearchSuggest'
