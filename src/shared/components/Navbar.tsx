import { Link, useLocation } from 'react-router-dom';

const NAV_LINKS = [
  { label: 'Inicio', href: '#', activePath: null },
  { label: 'Feed de amigos', href: '/feed', activePath: '/feed' },
  { label: 'Comunidades', href: '/', activePath: '/' },
  { label: 'Eventos', href: '#', activePath: null },
  { label: 'Foro', href: '#', activePath: null },
  { label: 'Recursos', href: '#', activePath: null },
];

interface NavbarProps {
  className?: string;
  direction?: 'row' | 'col';
}

export function Navbar({ className = '', direction = 'row' }: NavbarProps) {
  const { pathname } = useLocation();

  return (
    <nav className={`flex gap-1 ${direction === 'col' ? 'flex-col' : ''} ${className}`}>
      {NAV_LINKS.map((link) => {
        const isActive = link.activePath !== null && pathname === link.activePath;
        const className = `px-3 py-2 rounded-lg text-sm font-medium transition-colors ${
          isActive
            ? 'bg-primary text-white'
            : 'text-secondary hover:bg-primary/10 hover:text-primary'
        }`;

        if (link.href !== '#') {
          return (
            <Link key={link.label} to={link.href} className={className}>
              {link.label}
            </Link>
          );
        }

        return (
          <a
            key={link.label}
            href="#"
            onClick={(e) => e.preventDefault()}
            className={className}
          >
            {link.label}
          </a>
        );
      })}
    </nav>
  );
}
