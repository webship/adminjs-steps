// The dashboard of the test app: what the library holds, read from the dashboard handler of the server, with a link
// to each list. Our own component, bundled by the admin at the start.
import React, { useEffect, useState } from 'react';
import { ApiClient, useCurrentAdmin } from 'adminjs';
import { Box, H2, H5, Text, Link, Loader } from '@adminjs/design-system';

const api = new ApiClient();

const CARDS = [
  { key: 'books', label: 'Books', href: '/admin/resources/books' },
  { key: 'published', label: 'Published books', href: '/admin/resources/books?filters.status=published' },
  { key: 'drafts', label: 'Draft books', href: '/admin/resources/books?filters.status=draft' },
  { key: 'authors', label: 'Authors', href: '/admin/resources/authors' },
  { key: 'categories', label: 'Categories', href: '/admin/resources/categories' },
];

const Dashboard = () => {
  const [data, setData] = useState(null);
  const [currentAdmin] = useCurrentAdmin();

  useEffect(() => {
    api.getDashboard().then((response) => setData(response.data));
  }, []);

  return (
    <Box variant="grey" data-testid="dashboard">
      <Box variant="white" mb="xl">
        <H2>Library overview</H2>
        <Text>
          {currentAdmin ? `Welcome, ${currentAdmin.title}.` : 'Welcome.'}
          {' '}
          What the library holds today.
        </Text>
      </Box>
      {!data ? <Loader /> : (
        <Box flex flexDirection="row" flexWrap="wrap" as="ul" aria-label="Library overview">
          {CARDS.map((card) => (
            <Box as="li" key={card.key} variant="white" mr="lg" mb="lg" width={[1, 1 / 2, 1 / 3]} data-testid={`dashboard-${card.key}`}>
              <H5>{card.label}</H5>
              <Text fontSize="xxl" data-testid="dashboard-count">{data[card.key]}</Text>
              <Link href={card.href}>{`Open ${card.label.toLowerCase()}`}</Link>
            </Box>
          ))}
        </Box>
      )}
    </Box>
  );
};

export default Dashboard;
