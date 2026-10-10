import { Moon, Sun } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useAppearance } from '@/hooks/use-appearance';
import { cn } from '@/lib/utils';

interface ThemeToggleProps {
    className?: string;
    variant?: 'ghost' | 'outline' | 'default';
}

export function ThemeToggle({ className, variant = 'outline' }: ThemeToggleProps) {
    const { resolvedAppearance, updateAppearance } = useAppearance();

    const toggleTheme = () => {
        updateAppearance(resolvedAppearance === 'dark' ? 'light' : 'dark');
    };

    return (
        <Button
            type="button"
            variant={variant}
            size="icon"
            onClick={toggleTheme}
            className={cn('relative h-9 w-9 rounded-lg border-border', className)}
            title={resolvedAppearance === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
            aria-label="Toggle theme"
        >
            <Sun className="h-4 w-4 rotate-0 scale-100 transition-all dark:-rotate-90 dark:scale-0 text-amber-500" />
            <Moon className="absolute h-4 w-4 rotate-90 scale-0 transition-all dark:rotate-0 dark:scale-100 text-brand-gold" />
            <span className="sr-only">Toggle theme</span>
        </Button>
    );
}

export default ThemeToggle;
