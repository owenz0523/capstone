import Link from "next/link";
import { currentUser } from "@/lib/session";

export default async function Header() {
  const user = await currentUser();
  return (
    <header className="site-header">
      <div className="container">
        <Link href={user ? "/home" : "/"} className="logo">Ketchup</Link>
        <nav className="cluster" style={{ gap: 16 }}>
          {user ? (
            <>
              <span className="muted name">{user.name}</span>
              <form action="/api/auth/logout" method="post">
                <button className="btn btn-sm">Log out</button>
              </form>
            </>
          ) : (
            <Link href="/login" className="btn btn-sm">Log in</Link>
          )}
        </nav>
      </div>
    </header>
  );
}
