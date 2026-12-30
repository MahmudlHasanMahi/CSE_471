import {
  Dependencies,
  Injectable,
  ServiceUnavailableException,
} from '@nestjs/common';

@Injectable()
@Dependencies()
export class CoreProfilesClient {
  // Internal API (possible replacement with gRPC)
  async createProfile({ id, name, email }) {
    const baseUrl = (
      process.env.CORE_SERVICE_URL || 'http://localhost:3000'
    ).replace(/\/$/, '');
    const secret = process.env.INTERNAL_SERVICE_SECRET;

    if (!secret) {
      throw new Error('INTERNAL_SERVICE_SECRET is not configured');
    }

    let response;
    try {
      response = await fetch(`${baseUrl}/api/internal/profiles`, {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          'x-internal-secret': secret,
        },
        body: JSON.stringify({ id, name, email }),
        signal: AbortSignal.timeout(5000),
      });
    } catch {
      throw new ServiceUnavailableException(
        'Profile service is unavailable. Please try again.',
      );
    }

    if (!response.ok) {
      let message = 'Profile could not be created. Please try again.';
      try {
        const body = await response.json();
        if (typeof body?.message === 'string') message = body.message;
      } catch {
        message = 'Profile could not be created. Please try again.';
      }
      throw new ServiceUnavailableException(message);
    }

    return response.json();
  }
}
