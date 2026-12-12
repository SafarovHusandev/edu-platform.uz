import type { Metadata, Viewport } from 'next';

export const metadata: Metadata = {
  title: 'Tez yoz',
  description: "PIN kodni kiriting va Tez yoz bahsiga qo'shiling",
};

export const viewport: Viewport = {
  themeColor: '#141B3D',
};

// O'quvchi sahifasi: public, minimal layout (app/live bilan bir xil)
export default function TypingLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="dark flex min-h-svh flex-col bg-[#141B3D] text-white antialiased">
      {children}
    </div>
  );
}
