import { Box, Button, Group, Menu } from '@mantine/core';
import { IconChevronDown, IconLogout } from '@tabler/icons-react';
import classes from './Header.module.css';

type HeaderProps = {
  name?: string;
  onSignOut: () => void;
  onSignOutEverywhere: () => void;
};

export function Header({ name, onSignOut, onSignOutEverywhere }: HeaderProps) {
  return (
    <Box>
      <header className={classes.header}>
        <Group justify="space-between" h="100%" wrap="nowrap">
          <a href="https://rollout.com/">
            <img
              src={`${import.meta.env.BASE_URL}tools-logo.svg`}
              alt="Rollout Logo"
              width={350}
              height={30}
              style={{ maxWidth: '60vw', height: 'auto' }}
            />
          </a>
          {name && (
            <Menu position="bottom-end" withinPortal>
              <Menu.Target>
                <Button variant="default" rightSection={<IconChevronDown size={14} />}>
                  {name}
                </Button>
              </Menu.Target>
              <Menu.Dropdown>
                <Menu.Item leftSection={<IconLogout size={14} />} onClick={onSignOut}>
                  Sign out
                </Menu.Item>
                <Menu.Item leftSection={<IconLogout size={14} />} onClick={onSignOutEverywhere}>
                  Sign out everywhere
                </Menu.Item>
              </Menu.Dropdown>
            </Menu>
          )}
        </Group>
      </header>
    </Box>
  );
}
