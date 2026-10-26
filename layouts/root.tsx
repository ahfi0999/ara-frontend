import { AppShell, Box } from '@mantine/core';
import NavigationLoading from '../components/ui/NavigationLoading';
import RootHeader from '../components/root-header';

type RootLayoutProps = {
  children: React.ReactNode;
};

function RootLayout(props: RootLayoutProps) {
  // const { user, error, isLoading } = useUser();

  // if (isLoading) return <div>Loading...</div>;
  // if (error) return <div>{error.message}</div>;

  // if (!user) {
  //   return <LoginPage />;
  // }

  return (
    <AppShell header={<RootHeader />} pb="xl">
      <NavigationLoading><Box>{props.children}</Box></NavigationLoading>
    </AppShell>
  );
}

export default RootLayout;
