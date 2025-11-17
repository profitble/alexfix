import { useForm as useReactHookForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { extractBaseProfileUrl } from "@/lib/utils";

export const creatorFormSchema = z.object({
  name: z
    .string()
    .min(1, "Name is required")
    .transform((val) => {
      const firstName = val.trim().split(' ')[0]
      return firstName.charAt(0).toUpperCase() + firstName.slice(1).toLowerCase()
    }),
  instagramUrl: z
    .string()
    .min(1, "Instagram link is required")
    .refine((val) => {
      const trimmed = val.trim().toLowerCase();
      return trimmed.includes('instagram.com') && !trimmed.includes('tiktok.com');
    }, {
      message: "Must be an Instagram link (not TikTok)"
    })
    .transform((val) => val ? extractBaseProfileUrl(val.trim()) : ''),
  tiktokUrl: z
    .string()
    .min(1, "TikTok link is required")
    .refine((val) => {
      const trimmed = val.trim().toLowerCase();
      return trimmed.includes('tiktok.com') && !trimmed.includes('instagram.com');
    }, {
      message: "Must be a TikTok link (not Instagram)"
    })
    .transform((val) => val ? extractBaseProfileUrl(val.trim()) : ''),
  trial: z.enum(['yes', 'no']),
  startDate: z
    .string()
    .min(1)
    .refine((val) => {
      const mdRegex = /^\d{1,2}\/\d{1,2}$/;
      if (!mdRegex.test(val)) return false;
      const parts = val.split('/');
      const month = parseInt(parts[0], 10);
      const day = parseInt(parts[1], 10);
      return month >= 1 && month <= 12 && day >= 1 && day <= 31;
    }),
});

export type CreatorFormData = z.infer<typeof creatorFormSchema>;

export function useCreatorForm() {
  return useReactHookForm<CreatorFormData>({
    resolver: zodResolver(creatorFormSchema),
    mode: 'onBlur',
    reValidateMode: 'onChange',
    defaultValues: {
      name: '',
      instagramUrl: '',
      tiktokUrl: '',
      trial: 'no',
      startDate: '',
    },
  });
}

