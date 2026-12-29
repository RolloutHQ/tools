import { ActionIcon, Group, rem, Text } from '@mantine/core';
import { IconBrandGithub, IconBrandX, IconBrandYoutube } from '@tabler/icons-react';
import classes from './Footer.module.css';

const links = [
  { link: 'https://docs.rollout.com/security-and-legal/privacy-policy', label: 'Privacy' },
  { link: 'https://docs.rollout.com/security-and-legal/terms-of-service', label: 'Terms' },
];

const social = [
  { link: 'https://github.com/RolloutHQ', label: 'GitHub', Icon: IconBrandGithub },
  { link: 'https://twitter.com/rollouthq', label: 'X', Icon: IconBrandX },
  { link: 'https://youtube.com/@Rollout-Integrations', label: 'YouTube', Icon: IconBrandYoutube },
];

export function Footer() {
  return (
    <div className={classes.footer}>
      <div className={classes.inner}>
        <a href="https://rollout.com/">
          <img
            width={85}
            height={20}
            src={`${import.meta.env.BASE_URL}rollout-logo.svg`}
            alt="Rollout - Embedded Integrations Platform"
          />
        </a>

        <Group className={classes.links}>
          {links.map(({ link, label }) => (
            <a href={link} key={label} style={{ textDecoration: 'none' }}>
              <Text c="dimmed" lh={1} size="sm">
                {label}
              </Text>
            </a>
          ))}
        </Group>

        <Group gap="xs" justify="flex-end" wrap="nowrap">
          {social.map(({ link, label, Icon }) => (
            <ActionIcon
              key={label}
              component="a"
              href={link}
              aria-label={label}
              size="lg"
              variant="default"
              radius="xl"
            >
              <Icon style={{ width: rem(18), height: rem(18) }} stroke={1.5} />
            </ActionIcon>
          ))}
        </Group>
      </div>
    </div>
  );
}
