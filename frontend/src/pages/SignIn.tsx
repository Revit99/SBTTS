import { Alert, AlertIcon, Box, Button, FormControl, FormLabel, Heading, Input, Select, Stack, chakra } from "@chakra-ui/react";
import { useState, type FormEvent } from "react";
import { api, errorMessage } from "../services/api";
import type { Session, User } from "../types";

export function SignIn({ onSignIn }: { onSignIn: (session: Session) => void }) {
  const [role, setRole] = useState<User["role"]>("employee");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const fields = new FormData(event.currentTarget);
    setBusy(true);
    setError("");
    try {
      const session = await api<Session>("/auth/login", undefined, "POST", {
        email: fields.get("email"), password: fields.get("password"),
      });
      if (session.user.role !== role) throw new Error("Select the sign-in role that matches your account.");
      onSignIn(session);
    } catch (failure) {
      setError(errorMessage(failure));
    } finally {
      setBusy(false);
    }
  }

  return <Box maxW="440px" mx="auto" mt={{ base: 8, md: 20 }} p={{ base: 6, md: 9 }} bg="white" borderWidth="1px" borderRadius="2xl">
    <Heading size="lg" mb={6}>Sign in to SPTTS</Heading>
    <chakra.form onSubmit={submit}><Stack spacing={4}>
      {error && <Alert status="error"><AlertIcon />{error}</Alert>}
      <FormControl><FormLabel>Account role</FormLabel>
        <Select value={role} onChange={event => setRole(event.target.value as User["role"])}>
          <option value="employee">Employee</option><option value="admin">Admin</option>
        </Select>
      </FormControl>
      <FormControl isRequired><FormLabel>Email</FormLabel><Input name="email" type="email" autoComplete="username" /></FormControl>
      <FormControl isRequired><FormLabel>Password</FormLabel><Input name="password" type="password" autoComplete="current-password" /></FormControl>
      <Button type="submit" colorScheme="orange" bg="orange.400" color="gray.900" _hover={{ bg: "orange.300" }} _active={{ bg: "orange.500" }} isLoading={busy}>Sign in</Button>
    </Stack></chakra.form>
  </Box>;
}
