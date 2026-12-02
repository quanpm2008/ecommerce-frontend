import { Link } from 'react-router'
import { buttonClasses } from '../components/ui/button-styles'

export default function NotFoundPage() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center bg-bg p-6 text-center">
      <p className="text-small font-medium text-accent">404</p>
      <h1 className="mt-2 text-h1 text-text">Không tìm thấy trang</h1>
      <p className="mt-2 max-w-md text-body text-text-2">
        Liên kết có thể đã thay đổi hoặc không còn tồn tại.
      </p>
      <Link to="/" className={`${buttonClasses({ variant: 'primary' })} mt-6`}>
        Về trang chủ
      </Link>
    </main>
  )
}
