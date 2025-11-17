"use client";

import { useFormContext, Controller } from "react-hook-form";
import { Text, TextField, Select, Button, Spinner, Dialog } from "frosted-ui";
import { colors } from "@/lib/tokens";
import type { CreatorFormData } from "@/hooks/useForm";

interface CreatorFormProps {
  onSubmit: (data: CreatorFormData) => void;
  isSubmitting: boolean;
  onClose: () => void;
}

export function CreatorForm({ onSubmit, isSubmitting, onClose }: CreatorFormProps) {
  const {
    register,
    handleSubmit,
    formState: { errors, touchedFields },
    watch,
    control,
    setValue,
  } = useFormContext<CreatorFormData>();

  const formData = watch();
  const today = new Date();
  const month = String(today.getMonth() + 1);
  const day = String(today.getDate());
  const todayPlaceholder = `${month}/${day}`;
  
  const { onChange, ...startDateRegister } = register('startDate');

  return (
    <Dialog.Content className="max-w-lg">
      <Dialog.Title>
        <Text size="4" weight="bold" className="text-gray-12">
          Add Creator
        </Text>
      </Dialog.Title>

      <form 
        onSubmit={handleSubmit(onSubmit)}
        className="space-y-5"
        aria-label="Add creator form"
      >
        <div className="space-y-1">
          <Text as="label" htmlFor="name-input" size="2" className="block text-text-label font-medium">
            First Name <span aria-label="required" className="text-brand-red">*</span>
          </Text>
          <TextField.Root>
            <TextField.Input
              id="name-input"
              type="text"
              {...register('name')}
              aria-required="true"
              aria-invalid={errors.name ? 'true' : 'false'}
              aria-describedby={errors.name ? 'name-error' : undefined}
              placeholder="Enter first name"
              className={`border-border-light transition-colors focus:border-brand-green focus:ring-brand-green ${errors.name ? 'border-red-500 focus:border-red-500 focus:ring-red-500' : touchedFields.name && !errors.name && formData.name ? 'border-green-500' : ''}`}
              style={{
                borderColor: errors.name ? undefined : (touchedFields.name && !errors.name && formData.name ? undefined : colors.border.light),
              }}
              onMouseEnter={(e) => {
                if (!errors.name && !(touchedFields.name && !errors.name && formData.name)) {
                  e.currentTarget.style.borderColor = colors.border.hover;
                }
              }}
              onMouseLeave={(e) => {
                if (!errors.name && !(touchedFields.name && !errors.name && formData.name)) {
                  e.currentTarget.style.borderColor = colors.border.light;
                }
              }}
              autoComplete="given-name"
            />
          </TextField.Root>
          {errors.name && (
            <Text id="name-error" size="1" className="mt-1 text-brand-red" role="alert" aria-live="polite">
              {errors.name.message}
            </Text>
          )}
        </div>

        <div className="space-y-1">
          <Text as="label" htmlFor="instagram-input" size="2" className="block text-text-label font-medium">
            Instagram Link <span aria-label="required" className="text-brand-red">*</span>
          </Text>
          <TextField.Root>
            <TextField.Input
              id="instagram-input"
              type="url"
              {...register('instagramUrl', {
                validate: (value) => {
                  const trimmed = value?.trim().toLowerCase() || '';
                  if (!trimmed.includes('instagram.com')) {
                    return 'Must be an Instagram link';
                  }
                  if (trimmed.includes('tiktok.com')) {
                    return 'Must be an Instagram link (not TikTok)';
                  }
                  return true;
                }
              })}
              aria-required="true"
              aria-invalid={errors.instagramUrl ? 'true' : 'false'}
              aria-describedby={errors.instagramUrl ? 'instagram-error' : undefined}
              placeholder="https://instagram.com/username"
              className={`border-border-light transition-colors focus:border-brand-green focus:ring-brand-green ${errors.instagramUrl ? 'border-red-500 focus:border-red-500 focus:ring-red-500' : touchedFields.instagramUrl && !errors.instagramUrl && formData.instagramUrl ? 'border-green-500' : ''}`}
              style={{
                borderColor: errors.instagramUrl ? undefined : (touchedFields.instagramUrl && !errors.instagramUrl && formData.instagramUrl ? undefined : colors.border.light),
              }}
              onMouseEnter={(e) => {
                if (!errors.instagramUrl && !(touchedFields.instagramUrl && !errors.instagramUrl && formData.instagramUrl)) {
                  e.currentTarget.style.borderColor = colors.border.hover;
                }
              }}
              onMouseLeave={(e) => {
                if (!errors.instagramUrl && !(touchedFields.instagramUrl && !errors.instagramUrl && formData.instagramUrl)) {
                  e.currentTarget.style.borderColor = colors.border.light;
                }
              }}
              autoComplete="url"
            />
          </TextField.Root>
          {errors.instagramUrl && (
            <Text id="instagram-error" size="1" className="mt-1 text-brand-red" role="alert" aria-live="polite">
              {errors.instagramUrl.message}
            </Text>
          )}
        </div>

        <div className="space-y-1">
          <Text as="label" htmlFor="tiktok-input" size="2" className="block text-text-label font-medium">
            TikTok Link <span aria-label="required" className="text-brand-red">*</span>
          </Text>
          <TextField.Root>
            <TextField.Input
              id="tiktok-input"
              type="url"
              {...register('tiktokUrl', {
                validate: (value) => {
                  const trimmed = value?.trim().toLowerCase() || '';
                  if (!trimmed.includes('tiktok.com')) {
                    return 'Must be a TikTok link';
                  }
                  if (trimmed.includes('instagram.com')) {
                    return 'Must be a TikTok link (not Instagram)';
                  }
                  return true;
                }
              })}
              aria-required="true"
              aria-invalid={errors.tiktokUrl ? 'true' : 'false'}
              aria-describedby={errors.tiktokUrl ? 'tiktok-error' : undefined}
              placeholder="https://tiktok.com/@username"
              className={`border-border-light transition-colors focus:border-brand-green focus:ring-brand-green ${errors.tiktokUrl ? 'border-red-500 focus:border-red-500 focus:ring-red-500' : touchedFields.tiktokUrl && !errors.tiktokUrl && formData.tiktokUrl ? 'border-green-500' : ''}`}
              style={{
                borderColor: errors.tiktokUrl ? undefined : (touchedFields.tiktokUrl && !errors.tiktokUrl && formData.tiktokUrl ? undefined : colors.border.light),
              }}
              onMouseEnter={(e) => {
                if (!errors.tiktokUrl && !(touchedFields.tiktokUrl && !errors.tiktokUrl && formData.tiktokUrl)) {
                  e.currentTarget.style.borderColor = colors.border.hover;
                }
              }}
              onMouseLeave={(e) => {
                if (!errors.tiktokUrl && !(touchedFields.tiktokUrl && !errors.tiktokUrl && formData.tiktokUrl)) {
                  e.currentTarget.style.borderColor = colors.border.light;
                }
              }}
              autoComplete="url"
            />
          </TextField.Root>
          {errors.tiktokUrl && (
            <Text id="tiktok-error" size="1" className="mt-1 text-brand-red" role="alert" aria-live="polite">
              {errors.tiktokUrl.message}
            </Text>
          )}
        </div>

        <div className="flex gap-4">
          <div className="space-y-1 flex-1">
            <Text as="label" htmlFor="start-date-input" size="2" className="block text-text-label font-medium">
              Start Date <span aria-label="required" className="text-brand-red">*</span>
            </Text>
            <TextField.Root>
              <TextField.Input
                id="start-date-input"
                type="text"
                {...startDateRegister}
                aria-required="true"
                aria-invalid={errors.startDate ? 'true' : 'false'}
                aria-describedby={errors.startDate ? 'start-date-error' : undefined}
                placeholder={todayPlaceholder}
                maxLength={6}
                className={`border-border-light transition-colors focus:border-brand-green focus:ring-brand-green ${errors.startDate ? 'border-red-500 focus:border-red-500 focus:ring-red-500' : touchedFields.startDate && !errors.startDate && formData.startDate ? 'border-green-500' : ''}`}
                style={{
                  borderColor: errors.startDate ? undefined : (touchedFields.startDate && !errors.startDate && formData.startDate ? undefined : colors.border.light),
                }}
                onKeyDown={(e) => {
                  const allowedKeys = ['Backspace', 'Delete', 'ArrowLeft', 'ArrowRight', 'Tab', 'Enter'];
                  if (allowedKeys.includes(e.key)) return;
                  if (!/^\d$/.test(e.key)) {
                    e.preventDefault();
                  }
                }}
                onChange={(e) => {
                  const value = e.target.value.replace(/\D/g, '');
                  let formatted = value;
                  
                  if (value.length > 2) {
                    const month = value.slice(0, 2);
                    const day = value.slice(2);
                    formatted = month + '/' + day;
                  } else if (value.length === 2) {
                    formatted = value + '/';
                  }
                  
                  e.target.value = formatted;
                  setValue('startDate', formatted, { shouldValidate: true });
                  onChange(e);
                }}
                onMouseEnter={(e) => {
                  if (!errors.startDate && !(touchedFields.startDate && !errors.startDate && formData.startDate)) {
                    e.currentTarget.style.borderColor = colors.border.hover;
                  }
                }}
                onMouseLeave={(e) => {
                  if (!errors.startDate && !(touchedFields.startDate && !errors.startDate && formData.startDate)) {
                    e.currentTarget.style.borderColor = colors.border.light;
                  }
                }}
              />
            </TextField.Root>
          </div>

          <div className="space-y-1 flex-1">
            <Text as="label" htmlFor="trial-select" size="2" className="block text-text-label font-medium">
              Trial Status
            </Text>
            <Controller
              name="trial"
              control={control}
              render={({ field }) => (
                <Select.Root
                  value={field.value}
                  onValueChange={field.onChange}
                >
                  <Select.Trigger 
                    id="trial-select"
                    className="border-border-light transition-colors"
                    style={{ borderColor: colors.border.light }}
                    onMouseEnter={(e) => {
                      e.currentTarget.style.borderColor = colors.border.hover;
                    }}
                    onMouseLeave={(e) => {
                      e.currentTarget.style.borderColor = colors.border.light;
                    }}
                    aria-label="Trial status"
                  >
                    {field.value === 'yes' ? 'Yes' : 'No'}
                  </Select.Trigger>
                  <Select.Content>
                    <Select.Item value="yes">Yes</Select.Item>
                    <Select.Item value="no">No</Select.Item>
                  </Select.Content>
                </Select.Root>
              )}
            />
            {errors.trial && (
              <Text id="trial-error" size="1" className="mt-1 text-brand-red" role="alert" aria-live="polite">
                {errors.trial.message}
              </Text>
            )}
          </div>
        </div>

        <div className="flex gap-3 pt-2 border-t border-border-light">
          <Dialog.Close>
            <Button
              type="button"
              variant="surface"
              size="2"
              className="flex-1 bg-surface text-text border border-border"
              aria-label="Cancel adding creator"
              onClick={onClose}
            >
              Cancel
            </Button>
          </Dialog.Close>
          <Button
            type="submit"
            color="green"
            size="2"
            variant="classic"
            disabled={isSubmitting || !formData.name || !formData.instagramUrl || !formData.tiktokUrl || !formData.startDate}
            className="flex-1"
            aria-label={isSubmitting ? 'Adding creator...' : 'Add creator'}
          >
            {isSubmitting ? (
              <span className="text-gray-11 mr-2">
                <Spinner loading={true} />
              </span>
            ) : null}
            {isSubmitting ? 'Adding...' : 'Add Creator'}
          </Button>
        </div>
      </form>
    </Dialog.Content>
  );
}
