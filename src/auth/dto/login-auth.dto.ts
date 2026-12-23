import { IsNotEmpty, IsString } from 'class-validator'

export class LoginAuthDto {
  @IsString()
  @IsNotEmpty({ message: 'username cannot be empty' })
  username: string

  @IsString()
  @IsNotEmpty({ message: 'Password cannot be empty' })
  password: string
}
