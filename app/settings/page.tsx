"use client";

import { useState, useEffect, useCallback, useMemo, ReactNode } from 'react';
import { Text, TextField, Button, Spinner, Card } from 'frosted-ui';
import { toast } from 'sonner';
import Image from 'next/image';
import { loadSettingsFromAPI, saveSettingsToAPI, type Settings } from '@/lib/settings';
import { createErrorHandler } from '@/lib/error-handler';

// Component definitions (consolidated from components.tsx)
interface SettingsSectionProps {
  children: ReactNode;
  className?: string;
}

function SettingsSection({ children, className = '' }: SettingsSectionProps) {
  return (
    <Card 
      variant="classic" 
      className={`overflow-hidden rounded-2xl border-gray-200/60 bg-white/90 shadow-sm ${className}`}
    >
      {children}
    </Card>
  );
}

interface SectionHeaderProps {
  title: string;
  subtitle?: string;
}

function SectionHeader({ title, subtitle }: SectionHeaderProps) {
  return (
    <div className="border-b border-gray-200 px-5 py-4">
      <div className="flex flex-col gap-1">
        <Text size="3" weight="semi-bold" className="text-gray-12">
          {title}
        </Text>
        {subtitle && (
          <Text size="2" className="text-gray-11 font-normal">
            {subtitle}
          </Text>
        )}
      </div>
    </div>
  );
}

interface FieldProps {
  label: string;
  htmlFor: string;
  helperText?: string;
  children: ReactNode;
  className?: string;
}

function Field({ label, htmlFor, helperText, children, className = '' }: FieldProps) {
  return (
    <div className={`space-y-2 ${className}`}>
      <Text as="label" htmlFor={htmlFor} className="text-gray-12 font-medium block">
        {label}
      </Text>
      {children}
      {helperText && (
        <Text size="1" className="text-gray-11">
          {helperText}
        </Text>
      )}
    </div>
  );
}

interface SaveButtonProps {
  onClick: () => void;
  disabled: boolean;
  saving: boolean;
}

function SaveButton({ onClick, disabled, saving }: SaveButtonProps) {
  return (
    <div className="flex justify-end pt-4 border-t border-gray-200 mt-5">
      <Button
        color="blue"
        variant="classic"
        size="2"
        onClick={onClick}
        disabled={disabled}
      >
        {saving ? (
          <span className="flex items-center">
            <Spinner loading={true} />
            <span className="ml-2">Saving…</span>
          </span>
        ) : (
          'Save'
        )}
      </Button>
    </div>
  );
}

const DEFAULT_LOGO_URL = '/@logo.png';

export default function SettingsPage() {
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const [settings, setSettings] = useState<Settings | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState<string | null>(null);
  const errorHandler = useMemo(() => createErrorHandler({ component: 'Settings' }), []);

  // Form states
  const [projectName, setProjectName] = useState('');
  const [profilePictureUrl, setProfilePictureUrl] = useState<string | null>(DEFAULT_LOGO_URL);
  const [profilePictureFile, setProfilePictureFile] = useState<File | null>(null);

  useEffect(() => {
    const loadSettings = async () => {
      try {
        setLoading(true);
        const loadedSettings = await loadSettingsFromAPI();
        setSettings(loadedSettings);
        setProjectName(loadedSettings.project_name);
        setProfilePictureUrl(loadedSettings.profile_picture_url || DEFAULT_LOGO_URL);
      } catch (error) {
        errorHandler.handle(error);
        toast.error('Failed to load settings', { icon: null });
      } finally {
        setLoading(false);
      }
    };
    loadSettings();
  }, [errorHandler]);

  const handleProfilePictureChange = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      if (file.size > 5 * 1024 * 1024) {
        toast.error('Image size must be less than 5MB', { icon: null });
        return;
      }
      setProfilePictureFile(file);
      const reader = new FileReader();
      reader.onloadend = () => {
        setProfilePictureUrl(reader.result as string);
      };
      reader.readAsDataURL(file);
    }
  }, []);

  const handleSaveWhitelabel = useCallback(async () => {
    try {
      setSaving('whitelabel');
      let finalProfilePictureUrl: string = DEFAULT_LOGO_URL;

      if (profilePictureFile && profilePictureUrl) {
        finalProfilePictureUrl = profilePictureUrl;
      } else if (profilePictureUrl) {
        finalProfilePictureUrl = profilePictureUrl;
      }

      const updated = await saveSettingsToAPI({
        project_name: projectName,
        profile_picture_url: finalProfilePictureUrl,
      });

      setSettings(updated);
      toast.success('Whitelabel settings saved successfully', { icon: null });
    } catch (error) {
      errorHandler.handle(error);
      toast.error('Failed to save whitelabel settings', { icon: null });
    } finally {
      setSaving(null);
    }
  }, [projectName, profilePictureUrl, profilePictureFile, errorHandler]);

  if (loading) {
    return (
      <div className="flex-1 overflow-y-auto">
        <div className="p-8 flex items-center justify-center min-h-[400px]">
          <Spinner loading={true} />
        </div>
      </div>
    );
  }

  return (
    <main className="flex-1 overflow-y-auto">
      <div className="px-5 md:px-8 py-6">
        <div className="mb-6">
          <h1 className="text-2xl font-semibold text-gray-12 mb-1">Settings</h1>
          <p className="text-sm text-gray-11">Manage your project settings and preferences</p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* General Section */}
          <section>
            <SettingsSection>
              <SectionHeader title="General" subtitle="Customize your project name and logo" />
              <div className="p-5 space-y-5">
                <Field label="Profile Picture" htmlFor="profile-picture">
                  <div className="flex flex-col md:flex-row gap-4 items-start">
                    <div className="relative w-24 h-24 rounded-xl bg-white flex-shrink-0 overflow-hidden border border-gray-200 shadow-sm ring-1 ring-inset ring-gray-100">
                      {profilePictureUrl ? (
                        <Image
                          src={profilePictureUrl}
                          alt="Profile"
                          width={96}
                          height={96}
                          className="w-full h-full object-cover"
                          unoptimized={profilePictureUrl.startsWith('data:') || profilePictureUrl === DEFAULT_LOGO_URL}
                        />
                      ) : (
                        <div className="w-full h-full bg-white flex items-center justify-center border border-gray-200">
                          <span className="text-gray-500 text-xs font-medium">Logo</span>
                        </div>
                      )}
                    </div>
                    <div className="flex flex-col gap-2">
                      <input
                        id="profile-picture"
                        type="file"
                        accept="image/*"
                        onChange={handleProfilePictureChange}
                        className="hidden"
                      />
                      <Button
                        variant="classic"
                        size="2"
                        onClick={() => document.getElementById('profile-picture')?.click()}
                      >
                        Change Picture
                      </Button>
                      <Text size="1" className="text-gray-11 text-center">
                        Max 5 MB, JPG/PNG
                      </Text>
                    </div>
                  </div>
                </Field>

                <div className="border-t border-gray-200 pt-5 space-y-4">
                  <Field label="Project Name" htmlFor="project-name">
                    <TextField.Root>
                      <TextField.Input
                        id="project-name"
                        type="text"
                        value={projectName}
                        onChange={(e) => setProjectName(e.target.value)}
                        placeholder="Enter project name"
                        className="border-gray-200 h-11 focus:ring-2 focus:ring-[#1754D8] focus:ring-offset-1 transition-all duration-200"
                      />
                    </TextField.Root>
                  </Field>
                </div>

                <SaveButton
                  onClick={handleSaveWhitelabel}
                  disabled={saving === 'whitelabel'}
                  saving={saving === 'whitelabel'}
                />
              </div>
            </SettingsSection>
          </section>

          {/* Account Settings Section */}
          <section>
            <SettingsSection>
              <SectionHeader title="Account Settings" subtitle="Manage connected Discord accounts" />
              <div className="p-5 space-y-5">
                <div className="py-8 text-center">
                  <Text size="2" className="text-gray-11">
                    Discord authentication will be available soon.
                  </Text>
                </div>
              </div>
            </SettingsSection>
          </section>
        </div>
      </div>
    </main>
  );
}
