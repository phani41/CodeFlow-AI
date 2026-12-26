import type { ComponentProps } from 'react';
import type { ClerkProvider } from '@clerk/react';

type ClerkAppearance = ComponentProps<typeof ClerkProvider>['appearance'];

export const codeflowClerkAppearance: ClerkAppearance = {
  variables: {
    colorPrimary: '#635BDB',
    colorPrimaryForeground: '#FFFFFF',
    colorBackground: '#FFFFFF',
    colorForeground: '#172033',
    colorMuted: '#F8FAFC',
    colorMutedForeground: '#64748B',
    colorInput: '#F8FAFC',
    colorInputForeground: '#172033',
    colorBorder: '#E5E7EB',
    colorRing: 'rgba(99, 91, 219, 0.28)',
    colorNeutral: '#64748B',
    colorDanger: '#DC2626',
    colorSuccess: '#16A37A',
    borderRadius: '10px',
    fontFamily: 'Inter, ui-sans-serif, system-ui, -apple-system, sans-serif',
    fontFamilyButtons: 'Inter, ui-sans-serif, system-ui, -apple-system, sans-serif',
  },
  options: {
    socialButtonsVariant: 'blockButton',
    socialButtonsPlacement: 'top',
    shimmer: true,
    logoPlacement: 'none',
  },
  elements: {
    rootBox: 'w-full',
    cardBox: 'w-full shadow-none',
    card: 'w-full rounded-[14px] border border-[#E5E7EB] bg-white p-6 shadow-card',
    headerTitle: 'text-[#172033] font-bold tracking-tight',
    headerSubtitle: 'text-[#64748B] text-xs',
    socialButtonsBlockButton:
      'rounded-[10px] border border-[#E5E7EB] bg-white text-[#172033] hover:bg-[#F8FAFC] transition-colors',
    formFieldLabel: 'text-xs font-semibold text-[#172033]',
    formFieldInput:
      'rounded-[10px] border border-[#E5E7EB] bg-[#F8FAFC] text-[#172033] focus:border-[#635BDB] focus:bg-white',
    formButtonPrimary:
      'rounded-[10px] bg-[#635BDB] hover:bg-[#5249C9] text-white font-semibold shadow-sm transition-colors',
    footerActionLink: 'text-[#635BDB] hover:text-[#5249C9] font-semibold',
    identityPreviewEditButton: 'text-[#635BDB] hover:text-[#5249C9]',
    formResendCodeLink: 'text-[#635BDB] hover:text-[#5249C9]',
    userButtonPopoverCard:
      'rounded-[14px] border border-[#E5E7EB] shadow-elevated bg-white',
  },
};
