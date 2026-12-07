import { Badge, Box, Button, Container, Flex, Heading, Spinner, Text } from "@chakra-ui/react";
import { useEffect, useState } from "react";
import { Admin } from "./pages/Admin";
import { Employee } from "./pages/Employee";
import { SignIn } from "./pages/SignIn";
import { api } from "./services/api";
import type { Session, User } from "./types";

const storageKey = "sptts-token";

export function App() {
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(true);

  function signOut() {
    sessionStorage.removeItem(storageKey);
    setSession(null);
  }

  useEffect(() => {
    const token = sessionStorage.getItem(storageKey);
    window.addEventListener("sptts:signout", signOut);
    if (token) {
      api<User>("/auth/me", token).then(user => setSession({ user, access_token: token }))
        .catch(signOut).finally(() => setLoading(false));
    } else {
      setLoading(false);
    }
    return () => window.removeEventListener("sptts:signout", signOut);
  }, []);

  return <>
    <Box as="header" bg="#13233f" color="white">
      <Container maxW="1440px" px={{ base: 4, md: 8 }}>
        <Flex minH="70px" py={3} align="center" justify="space-between" gap={3} wrap="wrap">
          <Heading size="md">SPTTS <Text as="span" fontSize="sm" fontWeight="normal">Task Tracking</Text></Heading>
          {session && <Flex align="center" gap={3}>
            <Badge colorScheme="blue">{session.user.role}</Badge>
            <Text fontSize="sm">{session.user.name}</Text>
            <Button size="sm" onClick={signOut}>Sign out</Button>
          </Flex>}
        </Flex>
      </Container>
    </Box>
    <Container as="main" maxW="1440px" px={{ base: 4, md: 8 }} py={8}>
      {loading ? <Spinner aria-label="Loading" /> : session ? (
        session.user.role === "admin" ? <Admin token={session.access_token} /> : <Employee token={session.access_token} />
      ) : <SignIn onSignIn={value => {
        sessionStorage.setItem(storageKey, value.access_token);
        setSession(value);
      }} />}
    </Container>
  </>;
}
