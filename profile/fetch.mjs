import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const profileDir = dirname(fileURLToPath(import.meta.url));
const rootDir = resolve(profileDir, '..');
const token = process.env.GITHUB_TOKEN;

if (!token) {
  console.log('GITHUB_TOKEN is not set; skipping GitHub data fetch.');
  process.exit(0);
}

const config = JSON.parse(await readFile(resolve(profileDir, 'config.json'), 'utf8'));
const endpoint = 'https://api.github.com/graphql';
const repositoriesQuery = `
  query($login: String!, $from: DateTime!, $to: DateTime!) {
    user(login: $login) {
      followers { totalCount }
      repositories(first: 100, after: null, ownerAffiliations: OWNER, privacy: PUBLIC, orderBy: {field: UPDATED_AT, direction: DESC}) {
        totalCount
        pageInfo { hasNextPage endCursor }
        nodes {
          name
          url
          description
          stargazerCount
          primaryLanguage { name color }
          languages(first: 100, orderBy: {field: SIZE, direction: DESC}) {
            edges { size node { name } }
          }
        }
      }
      contributionsCollection(from: $from, to: $to) {
        totalCommitContributions
        contributionCalendar {
          totalContributions
          weeks {
            contributionDays {
              contributionCount
              date
              weekday
            }
          }
        }
      }
      pullRequests(first: 1) { totalCount }
      issues(first: 1) { totalCount }
    }
  }
`;

const nextRepositoriesQuery = `
  query($login: String!, $after: String!) {
    user(login: $login) {
      repositories(first: 100, after: $after, ownerAffiliations: OWNER, privacy: PUBLIC, orderBy: {field: UPDATED_AT, direction: DESC}) {
        pageInfo { hasNextPage endCursor }
        nodes {
          name
          url
          description
          stargazerCount
          primaryLanguage { name color }
          languages(first: 100, orderBy: {field: SIZE, direction: DESC}) {
            edges { size node { name } }
          }
        }
      }
    }
  }
`;

async function graphql(query, variables) {
  const response = await fetch(endpoint, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
      'User-Agent': config.username
    },
    body: JSON.stringify({ query, variables })
  });

  if (!response.ok) {
    throw new Error(`GitHub GraphQL request failed (${response.status} ${response.statusText}).`);
  }

  const payload = await response.json();
  if (payload.errors?.length) {
    throw new Error(`GitHub GraphQL error: ${payload.errors.map((error) => error.message).join('; ')}`);
  }
  return payload.data;
}

const to = new Date();
const from = new Date(to);
from.setUTCDate(from.getUTCDate() - 364);
const variables = {
  login: config.username,
  from: from.toISOString(),
  to: to.toISOString()
};

const data = await graphql(repositoriesQuery, variables);
const user = data.user;
if (!user) {
  throw new Error(`GitHub user "${config.username}" was not found.`);
}

const repositories = [...user.repositories.nodes];
let pageInfo = user.repositories.pageInfo;
while (pageInfo.hasNextPage) {
  const next = await graphql(nextRepositoriesQuery, {
    login: config.username,
    after: pageInfo.endCursor
  });
  const connection = next.user.repositories;
  repositories.push(...connection.nodes);
  pageInfo = connection.pageInfo;
}

const languageSizes = new Map();
for (const repository of repositories) {
  for (const { size, node } of repository.languages.edges) {
    languageSizes.set(node.name, (languageSizes.get(node.name) ?? 0) + size);
  }
}

const languageBytes = [...languageSizes.entries()]
  .map(([name, bytes]) => ({ name, bytes }))
  .sort((a, b) => b.bytes - a.bytes);
const totalLanguageBytes = languageBytes.reduce((total, language) => total + language.bytes, 0);
const languages = languageBytes.map((language) => ({
  ...language,
  percentage: totalLanguageBytes ? (language.bytes / totalLanguageBytes) * 100 : 0
}));

const calendar = user.contributionsCollection.contributionCalendar;
const days = calendar.weeks.flatMap((week) => week.contributionDays);
let longest = [];
let currentRun = [];
for (const day of days) {
  if (day.contributionCount > 0) {
    currentRun.push(day);
    if (currentRun.length > longest.length) longest = [...currentRun];
  } else {
    currentRun = [];
  }
}

const today = to.toISOString().slice(0, 10);
const lastDay = days.at(-1);
let activeEndIndex = days.length - 1;
if (lastDay?.date === today && lastDay.contributionCount === 0) activeEndIndex -= 1;
let currentStreak = 0;
while (activeEndIndex >= 0 && days[activeEndIndex].contributionCount > 0) {
  currentStreak += 1;
  activeEndIndex -= 1;
}
const streakStartIndex = days.length - currentStreak - (lastDay?.date === today && lastDay.contributionCount === 0 ? 1 : 0);
const currentEnd = currentStreak
  ? days[days.length - (lastDay?.date === today && lastDay.contributionCount === 0 ? 2 : 1)]
  : null;

const result = {
  generatedAt: to.toISOString(),
  username: config.username,
  followers: user.followers.totalCount,
  stats: {
    commits: user.contributionsCollection.totalCommitContributions,
    pullRequests: user.pullRequests.totalCount,
    issues: user.issues.totalCount,
    stars: repositories.reduce((total, repository) => total + repository.stargazerCount, 0),
    repositories: user.repositories.totalCount
  },
  repositories: repositories.map((repository) => ({
    name: repository.name,
    url: repository.url,
    description: repository.description,
    stars: repository.stargazerCount,
    language: repository.primaryLanguage?.name ?? null,
    languageColor: repository.primaryLanguage?.color ?? null
  })),
  languages,
  contributions: {
    total: calendar.totalContributions,
    weeks: calendar.weeks
  },
  streaks: {
    current: {
      days: currentStreak,
      start: currentStreak ? days[streakStartIndex]?.date ?? null : null,
      end: currentEnd?.date ?? null
    },
    longest: {
      days: longest.length,
      start: longest[0]?.date ?? null,
      end: longest.at(-1)?.date ?? null,
      dates: longest.map((day) => day.date)
    }
  }
};

const outputPath = resolve(profileDir, 'data', 'github.json');
await mkdir(dirname(outputPath), { recursive: true });
await writeFile(outputPath, `${JSON.stringify(result, null, 2)}\n`);
console.log(`Saved public GitHub data to ${resolve(rootDir, outputPath)}.`);
