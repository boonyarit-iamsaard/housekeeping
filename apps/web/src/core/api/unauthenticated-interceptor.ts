export function createUnauthenticatedInterceptor(
  onUnauthenticated: () => void,
): (response: Response) => Response {
  return (response) => {
    if (response.status === 401) {
      onUnauthenticated();
    }
    return response;
  };
}
